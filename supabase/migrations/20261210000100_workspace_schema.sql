create schema subtrack_private;
revoke all on schema subtrack_private from public, anon, authenticated, service_role;

do $$
begin
  if not exists (select 1 from pg_catalog.pg_roles where rolname = 'subtrack_workspace_writer') then
    create role subtrack_workspace_writer nologin noinherit nosuperuser nocreatedb nocreaterole nobypassrls;
  elsif exists (
    select 1 from pg_catalog.pg_roles where rolname = 'subtrack_workspace_writer'
    and (rolcanlogin or rolinherit or rolsuper or rolcreatedb or rolcreaterole or rolbypassrls or rolreplication)
  ) then
    raise exception 'Existing subtrack_workspace_writer has unexpected privileges';
  end if;
end
$$;
grant subtrack_workspace_writer to postgres;
grant usage on schema public, subtrack_private to subtrack_workspace_writer;

-- Supabase reserves Auth schema grants. Only this identity read runs as the migration owner.
create function subtrack_private.request_user_id()
returns uuid language sql stable security definer set search_path = ''
as $$
  select case when auth.jwt() ->> 'is_anonymous' is distinct from 'true' then auth.uid() end
$$;

create type public.workspace_status as enum ('active', 'deleting');
create type public.currency_code as enum ('IDR', 'USD', 'EUR', 'GBP', 'SGD', 'JPY', 'AUD', 'MYR');
create type public.billing_frequency as enum ('weekly', 'monthly', 'quarterly', 'yearly');
create type public.subscription_status as enum ('active', 'paused', 'cancelled');
create type public.week_start as enum ('sunday', 'monday');
create type public.category_icon as enum (
  'film', 'music', 'briefcase', 'sparkles', 'code', 'server',
  'graduation-cap', 'gamepad-2', 'heart', 'shapes'
);

create function subtrack_private.trim_text(value text)
returns text language sql immutable strict set search_path = ''
as $$
  select pg_catalog.btrim(value,
    U&' \0009\000A\000B\000C\000D\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF')
$$;

create function subtrack_private.no_card_number(value text)
returns boolean language plpgsql immutable strict set search_path = ''
as $$
declare
  sequence text[];
  groups text[];
  digits text;
  length integer;
  digit integer;
  checksum integer;
begin
  for sequence in select pg_catalog.regexp_matches(
    value collate pg_catalog."C",
    U&'[0-9](?:[-\0009\0020\00A0\1680\2000-\200A\202F\205F\3000\058A\05BE\1400\1806\2010-\2015\2E17\2E1A\2E3A-\2E3C\2E40\2E5D\301C\3030\30A0\FE31-\FE32\FE58\FE63\FF0D\2212\+010D6E\+010EAD]*[0-9]){12,}',
    'g'
  ) loop
    groups := pg_catalog.regexp_split_to_array(sequence[1], '[^0-9]+');
    for first_index in 1..pg_catalog.cardinality(groups) loop
      digits := '';
      for last_index in first_index..pg_catalog.cardinality(groups) loop
        digits := digits || groups[last_index];
        length := pg_catalog.length(digits);
        exit when length > 19;
        if length >= 13 then
          checksum := 0;
          for i in 1..length loop
            digit := pg_catalog.ascii(pg_catalog.substr(digits, i, 1)) - 48;
            if (length - i) % 2 = 1 then
              digit := digit * 2;
              if digit > 9 then digit := digit - 9; end if;
            end if;
            checksum := checksum + digit;
          end loop;
          if checksum % 10 = 0 then return false; end if;
        end if;
      end loop;
    end loop;
  end loop;
  return true;
end
$$;

create function subtrack_private.valid_text(value text, min_length integer, max_length integer)
returns boolean language sql immutable strict set search_path = ''
as $$
  select case when pg_catalog.char_length(value)
      + pg_catalog.char_length(pg_catalog.regexp_replace(
        value collate pg_catalog."C", U&'[^\+010000-\+10FFFF]', '', 'g'
      )) between min_length and max_length and value = subtrack_private.trim_text(value)
    then subtrack_private.no_card_number(value)
    else false end
$$;

create function subtrack_private.decode_url(value text)
returns text language plpgsql stable strict set search_path = ''
as $$
declare
  remaining text := value;
  bytes bytea := ''::bytea;
  percent integer := pg_catalog.strpos(remaining, '%');
begin
  while percent > 0 loop
    if pg_catalog.substr(remaining, percent + 1, 2) !~ '^[0-9a-fA-F]{2}$' then
      return null;
    end if;
    bytes := bytes || pg_catalog.convert_to(pg_catalog.left(remaining, percent - 1), 'UTF8')
      || pg_catalog.decode(pg_catalog.substr(remaining, percent + 1, 2), 'hex');
    remaining := pg_catalog.substr(remaining, percent + 3);
    percent := pg_catalog.strpos(remaining, '%');
  end loop;
  return pg_catalog.convert_from(bytes || pg_catalog.convert_to(remaining, 'UTF8'), 'UTF8');
exception when character_not_in_repertoire or untranslatable_character then
  return null;
end
$$;

create function subtrack_private.valid_website(value text)
returns boolean language plpgsql stable strict set search_path = ''
as $$
declare
  authority text[];
  host text;
  port text;
  decoded text;
begin
  if not subtrack_private.valid_text(value, 1, 2048)
    or value collate pg_catalog."C" ~ U&'[[:cntrl:]\0020\00A0\1680\2000-\200A\2028\2029\202F\205F\3000\FEFF]'
    or pg_catalog.strpos(value, pg_catalog.chr(92)) > 0 then
    return false;
  end if;
  authority := pg_catalog.regexp_match(value, '^https?://(\[[0-9A-Fa-f:.]+\]|[^:\[\]@/?#%]+)(?::([0-9]*))?(?:[/?#]|$)', 'i');
  if authority is null then return false; end if;
  host := authority[1];
  port := pg_catalog.ltrim(authority[2], '0');
  if pg_catalog.length(port) > 5 then return false; end if;
  if port <> '' and port::integer > 65535 then return false; end if;
  if pg_catalog.left(host, 1) = '[' then
    if pg_catalog.family(pg_catalog.substr(host, 2, pg_catalog.length(host) - 2)::inet) <> 6 then
      return false;
    end if;
  elsif host collate pg_catalog."C" !~ '^[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)*\.?$'
    or host collate pg_catalog."C" ~* '(^|\.)xn--' then
    -- PostgreSQL has no WHATWG/IDNA host parser. Limit direct writes to plain DNS hosts.
    return false;
  elsif host ~ '(^|\.)(0[xX][0-9A-Fa-f]+|[0-9]+)\.?$' then
    -- Accept canonical dotted IPv4. Leave legacy numeric host spellings outside the cloud contract.
    if host !~ '^(0|[1-9][0-9]{0,2})(\.(0|[1-9][0-9]{0,2})){3}$'
      or pg_catalog.family(host::inet) <> 4 then return false;
    end if;
  end if;
  decoded := subtrack_private.decode_url(value);
  return decoded is not null and subtrack_private.no_card_number(pg_catalog.replace(decoded, '+', ' '));
exception when invalid_text_representation then
  return false;
end
$$;

create table public.workspaces (
  user_id uuid primary key references auth.users(id) on delete cascade,
  status public.workspace_status not null default 'active',
  revision bigint not null default 0 check (revision between 0 and 9007199254740991),
  created_at timestamptz(3) not null default pg_catalog.clock_timestamp(),
  updated_at timestamptz(3) not null default pg_catalog.clock_timestamp(),
  check (updated_at >= created_at)
);

create table public.settings (
  user_id uuid primary key references public.workspaces(user_id) on delete cascade,
  base_currency public.currency_code not null default 'IDR',
  week_start public.week_start,
  unique (user_id, base_currency)
);

create table public.categories (
  user_id uuid not null references public.workspaces(user_id) on delete cascade,
  category_id text not null check (category_id collate pg_catalog."C" ~ '^[a-z][a-z0-9-]{0,39}$'),
  name text not null check (subtrack_private.valid_text(name, 1, 60)),
  color text not null check (color collate pg_catalog."C" ~ '^#[0-9A-Fa-f]{6}$'),
  icon public.category_icon not null,
  primary key (user_id, category_id)
);

create table public.subscriptions (
  user_id uuid not null references public.workspaces(user_id) on delete cascade,
  id uuid not null check (
    id::text ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
    or id in ('00000000-0000-0000-0000-000000000000', 'ffffffff-ffff-ffff-ffff-ffffffffffff')
  ),
  name text not null check (subtrack_private.valid_text(name, 1, 120)),
  amount_minor bigint not null check (amount_minor between 0 and 9007199254740991),
  currency public.currency_code not null,
  billing_frequency public.billing_frequency not null,
  first_billing_date date not null check (first_billing_date between '0001-01-01' and '9999-12-31'),
  category_id text not null,
  status public.subscription_status not null default 'active',
  payment_method text check (subtrack_private.valid_text(payment_method, 1, 80)),
  website_url text check (subtrack_private.valid_website(website_url)),
  notes text check (subtrack_private.valid_text(notes, 0, 1000)),
  color text check (color collate pg_catalog."C" ~ '^#[0-9A-Fa-f]{6}$'),
  created_at timestamptz(3) not null default pg_catalog.clock_timestamp(),
  updated_at timestamptz(3) not null default pg_catalog.clock_timestamp(),
  revision bigint not null default 1 check (revision between 1 and 9007199254740991),
  check (updated_at >= created_at),
  primary key (user_id, id),
  foreign key (user_id, category_id) references public.categories(user_id, category_id)
);

create index subscriptions_owner_category_idx on public.subscriptions(user_id, category_id);

create table public.exchange_rates (
  user_id uuid not null,
  source_currency public.currency_code not null,
  base_currency public.currency_code not null,
  rate text not null check (
    rate collate pg_catalog."C" ~ '^(0|[1-9][0-9]{0,11})(\.[0-9]{1,12})?$'
    and rate collate pg_catalog."C" ~ '[1-9]'
  ),
  primary key (user_id, source_currency),
  foreign key (user_id, base_currency) references public.settings(user_id, base_currency) on delete cascade,
  check (source_currency <> base_currency)
);

create index exchange_rates_owner_base_idx on public.exchange_rates(user_id, base_currency);

create table subtrack_private.import_receipts (
  user_id uuid not null references public.workspaces(user_id) on delete cascade,
  request_id uuid not null,
  payload_hash text not null check (payload_hash collate pg_catalog."C" ~ '^[0-9a-f]{64}$'),
  workspace_revision bigint not null check (workspace_revision between 1 and 9007199254740991),
  subscription_count integer not null check (subscription_count between 0 and 2000),
  category_count integer not null check (category_count between 1 and 100),
  committed_at timestamptz(3) not null default pg_catalog.clock_timestamp(),
  primary key (user_id, request_id)
);

create function subtrack_private.enforce_workspace_limit()
returns trigger language plpgsql set search_path = ''
as $$
declare
  total bigint;
  maximum integer;
begin
  if tg_op = 'UPDATE' and new.user_id = old.user_id then return new; end if;
  -- Same lock order as RPCs, including inserts from future import transactions.
  perform 1 from public.workspaces as w where w.user_id = new.user_id for update;
  if tg_table_name = 'subscriptions' then
    maximum := 2000;
    select count(*) into total from public.subscriptions as s where s.user_id = new.user_id;
  else
    maximum := 100;
    select count(*) into total from public.categories as c where c.user_id = new.user_id;
  end if;
  if total >= maximum then
    raise exception using errcode = '23514', message = 'Workspace record limit reached';
  end if;
  return new;
end
$$;

create trigger subscriptions_workspace_limit before insert or update of user_id on public.subscriptions
for each row execute function subtrack_private.enforce_workspace_limit();
create trigger categories_workspace_limit before insert or update of user_id on public.categories
for each row execute function subtrack_private.enforce_workspace_limit();

alter table public.workspaces enable row level security;
alter table public.settings enable row level security;
alter table public.categories enable row level security;
alter table public.subscriptions enable row level security;
alter table public.exchange_rates enable row level security;
alter table subtrack_private.import_receipts enable row level security;

create policy workspace_read on public.workspaces for select to authenticated
using (
  user_id = (select auth.uid()) and status = 'active'
  and (select auth.jwt() ->> 'is_anonymous') is distinct from 'true'
);
create policy workspace_writer_read on public.workspaces for select to subtrack_workspace_writer
using (user_id = (select subtrack_private.request_user_id()) and status = 'active');
create policy workspace_initialize on public.workspaces for insert to subtrack_workspace_writer
with check (user_id = (select subtrack_private.request_user_id()) and status = 'active');
create policy workspace_revision on public.workspaces for update to subtrack_workspace_writer
using (user_id = (select subtrack_private.request_user_id()) and status = 'active')
with check (user_id = (select subtrack_private.request_user_id()) and status = 'active');

create policy settings_read on public.settings for select to authenticated
using (user_id = (select auth.uid()) and exists (
  select 1 from public.workspaces w where w.user_id = settings.user_id and w.status = 'active'
));
create policy settings_write on public.settings for all to subtrack_workspace_writer
using (user_id = (select subtrack_private.request_user_id()) and exists (
  select 1 from public.workspaces w where w.user_id = settings.user_id and w.status = 'active'
))
with check (user_id = (select subtrack_private.request_user_id()) and exists (
  select 1 from public.workspaces w where w.user_id = settings.user_id and w.status = 'active'
));

create policy categories_read on public.categories for select to authenticated
using (user_id = (select auth.uid()) and exists (
  select 1 from public.workspaces w where w.user_id = categories.user_id and w.status = 'active'
));
create policy categories_seed on public.categories for insert to subtrack_workspace_writer
with check (user_id = (select subtrack_private.request_user_id()) and exists (
  select 1 from public.workspaces w where w.user_id = categories.user_id and w.status = 'active'
));
create policy categories_count on public.categories for select to subtrack_workspace_writer
using (user_id = (select subtrack_private.request_user_id()) and exists (
  select 1 from public.workspaces w where w.user_id = categories.user_id and w.status = 'active'
));

create policy subscriptions_read on public.subscriptions for select to authenticated
using (user_id = (select auth.uid()) and exists (
  select 1 from public.workspaces w where w.user_id = subscriptions.user_id and w.status = 'active'
));
create policy subscriptions_write on public.subscriptions for all to subtrack_workspace_writer
using (user_id = (select subtrack_private.request_user_id()) and exists (
  select 1 from public.workspaces w where w.user_id = subscriptions.user_id and w.status = 'active'
))
with check (user_id = (select subtrack_private.request_user_id()) and exists (
  select 1 from public.workspaces w where w.user_id = subscriptions.user_id and w.status = 'active'
));

create policy exchange_rates_read on public.exchange_rates for select to authenticated
using (user_id = (select auth.uid()) and exists (
  select 1 from public.workspaces w where w.user_id = exchange_rates.user_id and w.status = 'active'
));
create policy exchange_rates_write on public.exchange_rates for all to subtrack_workspace_writer
using (user_id = (select subtrack_private.request_user_id()) and exists (
  select 1 from public.workspaces w where w.user_id = exchange_rates.user_id and w.status = 'active'
))
with check (user_id = (select subtrack_private.request_user_id()) and exists (
  select 1 from public.workspaces w where w.user_id = exchange_rates.user_id and w.status = 'active'
));

revoke all on table public.workspaces, public.settings, public.categories, public.subscriptions,
  public.exchange_rates, subtrack_private.import_receipts from public, anon, authenticated, service_role;
grant select on table public.workspaces, public.settings, public.categories,
  public.subscriptions, public.exchange_rates to authenticated;
grant select on table public.workspaces, public.settings, public.categories,
  public.subscriptions, public.exchange_rates to subtrack_workspace_writer;
grant insert (user_id) on public.workspaces to subtrack_workspace_writer;
grant update (revision, updated_at) on public.workspaces to subtrack_workspace_writer;
grant insert (user_id) on public.settings to subtrack_workspace_writer;
grant update (base_currency, week_start) on public.settings to subtrack_workspace_writer;
grant insert (user_id, category_id, name, color, icon) on public.categories to subtrack_workspace_writer;
grant insert (
  user_id, id, name, amount_minor, currency, billing_frequency, first_billing_date,
  category_id, status, payment_method, website_url, notes, color, created_at, updated_at, revision
) on public.subscriptions to subtrack_workspace_writer;
grant update (
  name, amount_minor, currency, billing_frequency, first_billing_date, category_id,
  status, payment_method, website_url, notes, color, updated_at, revision
) on public.subscriptions to subtrack_workspace_writer;
grant delete on public.subscriptions to subtrack_workspace_writer;
grant insert (user_id, source_currency, base_currency, rate) on public.exchange_rates to subtrack_workspace_writer;
grant update (rate), delete on public.exchange_rates to subtrack_workspace_writer;

revoke execute on all functions in schema subtrack_private from public, anon, authenticated, service_role;
grant execute on all functions in schema subtrack_private to subtrack_workspace_writer;
