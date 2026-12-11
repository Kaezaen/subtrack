create function subtrack_private.failure(
  code text, workspace_revision bigint default null, subscription_revision bigint default null
)
returns jsonb language sql immutable set search_path = ''
as $$
  select pg_catalog.jsonb_strip_nulls(pg_catalog.jsonb_build_object(
    'ok', false, 'code', code, 'workspaceRevision', workspace_revision,
    'subscriptionRevision', subscription_revision
  ))
$$;

create function subtrack_private.lock_workspace(owner_id uuid)
returns bigint language sql volatile set search_path = ''
as $$
  select revision from public.workspaces where user_id = owner_id and status = 'active' for update
$$;

create function subtrack_private.bump_workspace(owner_id uuid)
returns bigint language sql volatile set search_path = ''
as $$
  update public.workspaces
  set revision = revision + 1, updated_at = greatest(updated_at, pg_catalog.clock_timestamp())
  where user_id = owner_id and status = 'active'
  returning revision
$$;

create function subtrack_private.valid_subscription_input(input jsonb, creating boolean)
returns boolean language sql immutable set search_path = ''
as $$
  select case
    when pg_catalog.jsonb_typeof(input) is distinct from 'object' then false
    when pg_catalog.octet_length(input::text) > 32768 or input = '{}'::jsonb then false
    else (
      (not creating or input ?& array[
        'name','amountMinor','currency','billingFrequency','firstBillingDate','categoryId'
      ])
      and not exists (
        select 1 from pg_catalog.jsonb_each(input) as field(key, value)
        where not (
          (key in ('name','amountMinor','currency','billingFrequency','firstBillingDate','categoryId','status')
            and pg_catalog.jsonb_typeof(value) = 'string')
          or (key in ('paymentMethod','websiteUrl','notes','color')
            and (pg_catalog.jsonb_typeof(value) = 'string' or (not creating and value = 'null'::jsonb)))
        )
      )
      and (not input ? 'amountMinor' or input ->> 'amountMinor' collate pg_catalog."C" ~ '^(0|[1-9][0-9]{0,15})$')
      and (not input ? 'firstBillingDate' or input ->> 'firstBillingDate' collate pg_catalog."C" ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
    )
  end
$$;

create function public.initialize_workspace()
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  owner_id uuid := subtrack_private.request_user_id();
  current_revision bigint;
begin
  if owner_id is null then return subtrack_private.failure('forbidden'); end if;
  insert into public.workspaces (user_id) values (owner_id)
  on conflict (user_id) do nothing;
  if found then
    insert into public.settings(user_id) values (owner_id);
    insert into public.categories(user_id, category_id, name, color, icon) values
      (owner_id, 'entertainment', 'Entertainment', '#8B5367', 'film'),
      (owner_id, 'music', 'Music', '#496491', 'music'),
      (owner_id, 'productivity', 'Productivity', '#426C59', 'briefcase'),
      (owner_id, 'ai-tools', 'AI Tools', '#71547B', 'sparkles'),
      (owner_id, 'development', 'Development', '#356A73', 'code'),
      (owner_id, 'infrastructure', 'Infrastructure', '#5E6A6D', 'server'),
      (owner_id, 'education', 'Education', '#8B5E3C', 'graduation-cap'),
      (owner_id, 'gaming', 'Gaming', '#A35241', 'gamepad-2'),
      (owner_id, 'lifestyle', 'Lifestyle', '#617343', 'heart'),
      (owner_id, 'other', 'Other', '#6B6259', 'shapes');
    current_revision := 0;
  else
    select w.revision into current_revision
    from public.workspaces w where w.user_id = owner_id and w.status = 'active';
    if not found then return subtrack_private.failure('forbidden'); end if;
  end if;
  return pg_catalog.jsonb_build_object('ok', true, 'workspaceRevision', current_revision);
exception when foreign_key_violation then
  return subtrack_private.failure('forbidden');
end
$$;

create function public.read_workspace_snapshot()
returns jsonb language sql stable security invoker set search_path = ''
as $$
  with workspace as (
    select w.user_id, w.revision
    from public.workspaces w
    where w.user_id = (select auth.uid()) and w.status = 'active'
  ),
  subscription_list as (
    select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_strip_nulls(pg_catalog.jsonb_build_object(
      'id', s.id, 'name', s.name, 'amountMinor', s.amount_minor::text, 'currency', s.currency,
      'billingFrequency', s.billing_frequency, 'firstBillingDate', s.first_billing_date,
      'categoryId', s.category_id, 'status', s.status, 'paymentMethod', s.payment_method,
      'websiteUrl', s.website_url, 'notes', s.notes, 'color', s.color,
      'createdAt', pg_catalog.to_char(s.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
      'updatedAt', pg_catalog.to_char(s.updated_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    )) order by s.created_at, s.id), '[]'::jsonb) as records,
      coalesce(pg_catalog.jsonb_object_agg(s.id, s.revision), '{}'::jsonb) as revisions
    from public.subscriptions s join workspace w on w.user_id = s.user_id
  )
  select coalesce((
    select pg_catalog.jsonb_build_object(
      'ok', true, 'userId', w.user_id, 'workspaceRevision', w.revision,
      'subscriptionRevisions', sl.revisions,
      'snapshot', pg_catalog.jsonb_build_object(
        'schemaVersion', 1,
        'subscriptions', sl.records,
        'categories', (
          select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
            'id', c.category_id, 'name', c.name, 'color', c.color, 'icon', c.icon
          ) order by c.category_id), '[]'::jsonb)
          from public.categories c where c.user_id = w.user_id
        ),
        'settings', pg_catalog.jsonb_strip_nulls(pg_catalog.jsonb_build_object(
          'baseCurrency', s.base_currency, 'weekStart', s.week_start,
          'exchangeRates', (
            select coalesce(pg_catalog.jsonb_object_agg(r.source_currency, r.rate), '{}'::jsonb)
            from public.exchange_rates r where r.user_id = w.user_id
          )
        ))
      )
    )
    from workspace w join public.settings s on s.user_id = w.user_id cross join subscription_list sl
  ), '{"ok":false,"code":"forbidden"}'::jsonb)
$$;

create function public.create_subscription(p_id uuid, p_expected_workspace_revision bigint, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  owner_id uuid := subtrack_private.request_user_id();
  current_revision bigint := subtrack_private.lock_workspace(owner_id);
  row_revision bigint;
  created timestamptz(3) := pg_catalog.clock_timestamp();
begin
  if current_revision is null then return subtrack_private.failure('forbidden'); end if;
  if p_id is null or p_expected_workspace_revision is null or p_expected_workspace_revision < 0
    or not subtrack_private.valid_subscription_input(p_input, true) then
    return subtrack_private.failure('validation');
  end if;
  select s.revision into row_revision
  from public.subscriptions s where s.user_id = owner_id and s.id = p_id;
  if found or current_revision <> p_expected_workspace_revision then
    return subtrack_private.failure('conflict', current_revision, row_revision);
  end if;
  insert into public.subscriptions (
    user_id, id, name, amount_minor, currency, billing_frequency, first_billing_date, category_id,
    status, payment_method, website_url, notes, color, created_at, updated_at, revision
  ) values (
    owner_id, p_id, subtrack_private.trim_text(p_input ->> 'name'), (p_input ->> 'amountMinor')::bigint,
    (p_input ->> 'currency')::public.currency_code, (p_input ->> 'billingFrequency')::public.billing_frequency,
    (p_input ->> 'firstBillingDate')::date, p_input ->> 'categoryId',
    coalesce((p_input ->> 'status')::public.subscription_status, 'active'),
    subtrack_private.trim_text(p_input ->> 'paymentMethod'), subtrack_private.trim_text(p_input ->> 'websiteUrl'),
    subtrack_private.trim_text(p_input ->> 'notes'), p_input ->> 'color', created, created,
    current_revision + 1
  ) returning revision into row_revision;
  return pg_catalog.jsonb_build_object(
    'ok', true, 'workspaceRevision', subtrack_private.bump_workspace(owner_id),
    'subscriptionId', p_id, 'subscriptionRevision', row_revision
  );
exception when data_exception or integrity_constraint_violation then
  return subtrack_private.failure('validation');
end
$$;

create function public.update_subscription(p_id uuid, p_expected_row_revision bigint, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  owner_id uuid := subtrack_private.request_user_id();
  current_revision bigint := subtrack_private.lock_workspace(owner_id);
  existing public.subscriptions%rowtype;
  new_currency public.currency_code;
  row_revision bigint;
begin
  if current_revision is null then return subtrack_private.failure('forbidden'); end if;
  if p_id is null or p_expected_row_revision is null or p_expected_row_revision < 1
    or not subtrack_private.valid_subscription_input(p_input, false) then
    return subtrack_private.failure('validation');
  end if;
  select s.* into existing from public.subscriptions s where s.user_id = owner_id and s.id = p_id;
  if not found then return subtrack_private.failure('not_found'); end if;
  if existing.revision <> p_expected_row_revision then
    return subtrack_private.failure('conflict', current_revision, existing.revision);
  end if;
  new_currency := coalesce((p_input ->> 'currency')::public.currency_code, existing.currency);
  if (new_currency = 'JPY') <> (existing.currency = 'JPY') and not p_input ? 'amountMinor' then
    return subtrack_private.failure('validation');
  end if;
  update public.subscriptions s set
    name = coalesce(subtrack_private.trim_text(p_input ->> 'name'), existing.name),
    amount_minor = coalesce((p_input ->> 'amountMinor')::bigint, existing.amount_minor),
    currency = new_currency,
    billing_frequency = coalesce((p_input ->> 'billingFrequency')::public.billing_frequency, existing.billing_frequency),
    first_billing_date = coalesce((p_input ->> 'firstBillingDate')::date, existing.first_billing_date),
    category_id = coalesce(p_input ->> 'categoryId', existing.category_id),
    status = coalesce((p_input ->> 'status')::public.subscription_status, existing.status),
    payment_method = case when p_input ? 'paymentMethod' then subtrack_private.trim_text(p_input ->> 'paymentMethod') else existing.payment_method end,
    website_url = case when p_input ? 'websiteUrl' then subtrack_private.trim_text(p_input ->> 'websiteUrl') else existing.website_url end,
    notes = case when p_input ? 'notes' then subtrack_private.trim_text(p_input ->> 'notes') else existing.notes end,
    color = case when p_input ? 'color' then p_input ->> 'color' else existing.color end,
    updated_at = greatest(s.updated_at, pg_catalog.clock_timestamp()),
    revision = current_revision + 1
  where s.user_id = owner_id and s.id = p_id returning revision into row_revision;
  return pg_catalog.jsonb_build_object(
    'ok', true, 'workspaceRevision', subtrack_private.bump_workspace(owner_id),
    'subscriptionId', p_id, 'subscriptionRevision', row_revision
  );
exception when data_exception or integrity_constraint_violation then
  return subtrack_private.failure('validation');
end
$$;

create function public.delete_subscription(p_id uuid, p_expected_row_revision bigint)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  owner_id uuid := subtrack_private.request_user_id();
  current_revision bigint := subtrack_private.lock_workspace(owner_id);
  row_revision bigint;
begin
  if current_revision is null then return subtrack_private.failure('forbidden'); end if;
  if p_id is null or p_expected_row_revision is null or p_expected_row_revision < 1 then
    return subtrack_private.failure('validation');
  end if;
  select s.revision into row_revision from public.subscriptions s where s.user_id = owner_id and s.id = p_id;
  if not found then return subtrack_private.failure('not_found'); end if;
  if row_revision <> p_expected_row_revision then
    return subtrack_private.failure('conflict', current_revision, row_revision);
  end if;
  delete from public.subscriptions s where s.user_id = owner_id and s.id = p_id;
  return pg_catalog.jsonb_build_object(
    'ok', true, 'workspaceRevision', subtrack_private.bump_workspace(owner_id), 'subscriptionId', p_id
  );
end
$$;

create function public.change_subscription_status(p_id uuid, p_expected_row_revision bigint, p_status text)
returns jsonb language sql volatile security invoker set search_path = ''
as $$
  select public.update_subscription(p_id, p_expected_row_revision, pg_catalog.jsonb_build_object('status', p_status))
$$;

create function public.update_settings(p_expected_workspace_revision bigint, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  owner_id uuid := subtrack_private.request_user_id();
  current_revision bigint := subtrack_private.lock_workspace(owner_id);
  old_base public.currency_code;
  new_base public.currency_code;
  new_week public.week_start;
begin
  if current_revision is null then return subtrack_private.failure('forbidden'); end if;
  if p_expected_workspace_revision is null or p_expected_workspace_revision < 0
    or pg_catalog.jsonb_typeof(p_input) is distinct from 'object' then
    return subtrack_private.failure('validation');
  end if;
  if pg_catalog.octet_length(p_input::text) > 256 or p_input = '{}'::jsonb or exists (
    select 1 from pg_catalog.jsonb_each(p_input) as field(key, value)
    where key not in ('baseCurrency','weekStart') or pg_catalog.jsonb_typeof(value) <> 'string'
  ) then return subtrack_private.failure('validation'); end if;
  if current_revision <> p_expected_workspace_revision then
    return subtrack_private.failure('conflict', current_revision);
  end if;
  select s.base_currency into old_base from public.settings s where s.user_id = owner_id;
  new_base := coalesce((p_input ->> 'baseCurrency')::public.currency_code, old_base);
  new_week := (p_input ->> 'weekStart')::public.week_start;
  if old_base <> new_base then
    delete from public.exchange_rates r where r.user_id = owner_id;
  end if;
  update public.settings s set base_currency = new_base, week_start = coalesce(new_week, s.week_start)
  where s.user_id = owner_id;
  return pg_catalog.jsonb_build_object('ok', true, 'workspaceRevision', subtrack_private.bump_workspace(owner_id));
exception when data_exception or integrity_constraint_violation then
  return subtrack_private.failure('validation');
end
$$;

create function public.set_exchange_rate(p_expected_workspace_revision bigint, p_source_currency text, p_rate text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  owner_id uuid := subtrack_private.request_user_id();
  current_revision bigint := subtrack_private.lock_workspace(owner_id);
  source public.currency_code;
  base public.currency_code;
begin
  if current_revision is null then return subtrack_private.failure('forbidden'); end if;
  if p_expected_workspace_revision is null or p_expected_workspace_revision < 0
    or p_source_currency is null or pg_catalog.length(p_source_currency) <> 3
    or p_rate is null or pg_catalog.length(p_rate) > 25 then
    return subtrack_private.failure('validation');
  end if;
  if current_revision <> p_expected_workspace_revision then
    return subtrack_private.failure('conflict', current_revision);
  end if;
  source := p_source_currency::public.currency_code;
  select s.base_currency into base from public.settings s where s.user_id = owner_id;
  insert into public.exchange_rates(user_id, source_currency, base_currency, rate)
  values (owner_id, source, base, p_rate)
  on conflict (user_id, source_currency) do update set rate = excluded.rate;
  return pg_catalog.jsonb_build_object('ok', true, 'workspaceRevision', subtrack_private.bump_workspace(owner_id));
exception when data_exception or integrity_constraint_violation then
  return subtrack_private.failure('validation');
end
$$;

create function public.remove_exchange_rate(p_expected_workspace_revision bigint, p_source_currency text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  owner_id uuid := subtrack_private.request_user_id();
  current_revision bigint := subtrack_private.lock_workspace(owner_id);
begin
  if current_revision is null then return subtrack_private.failure('forbidden'); end if;
  if p_expected_workspace_revision is null or p_expected_workspace_revision < 0
    or p_source_currency is null or pg_catalog.length(p_source_currency) <> 3 then
    return subtrack_private.failure('validation');
  end if;
  if current_revision <> p_expected_workspace_revision then
    return subtrack_private.failure('conflict', current_revision);
  end if;
  delete from public.exchange_rates r
  where r.user_id = owner_id and r.source_currency = p_source_currency::public.currency_code;
  return pg_catalog.jsonb_build_object('ok', true, 'workspaceRevision', subtrack_private.bump_workspace(owner_id));
exception when invalid_text_representation then
  return subtrack_private.failure('validation');
end
$$;

grant create on schema public to subtrack_workspace_writer;
alter function public.initialize_workspace() owner to subtrack_workspace_writer;
alter function public.create_subscription(uuid,bigint,jsonb) owner to subtrack_workspace_writer;
alter function public.update_subscription(uuid,bigint,jsonb) owner to subtrack_workspace_writer;
alter function public.delete_subscription(uuid,bigint) owner to subtrack_workspace_writer;
alter function public.update_settings(bigint,jsonb) owner to subtrack_workspace_writer;
alter function public.set_exchange_rate(bigint,text,text) owner to subtrack_workspace_writer;
alter function public.remove_exchange_rate(bigint,text) owner to subtrack_workspace_writer;
revoke create on schema public from subtrack_workspace_writer;

revoke execute on all functions in schema subtrack_private from public, anon, authenticated, service_role;
grant execute on all functions in schema subtrack_private to subtrack_workspace_writer;
revoke execute on function public.initialize_workspace(), public.read_workspace_snapshot(),
  public.create_subscription(uuid,bigint,jsonb), public.update_subscription(uuid,bigint,jsonb),
  public.delete_subscription(uuid,bigint), public.change_subscription_status(uuid,bigint,text),
  public.update_settings(bigint,jsonb), public.set_exchange_rate(bigint,text,text),
  public.remove_exchange_rate(bigint,text) from public, anon, authenticated, service_role;
grant execute on function public.initialize_workspace(), public.read_workspace_snapshot(),
  public.create_subscription(uuid,bigint,jsonb), public.update_subscription(uuid,bigint,jsonb),
  public.delete_subscription(uuid,bigint), public.change_subscription_status(uuid,bigint,text),
  public.update_settings(bigint,jsonb), public.set_exchange_rate(bigint,text,text),
  public.remove_exchange_rate(bigint,text) to authenticated;
