begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(30);

select set_eq(
  $$select oid::regclass::text from pg_catalog.pg_class
     where relrowsecurity and oid in (
       'public.workspaces'::regclass, 'public.settings'::regclass,
       'public.categories'::regclass, 'public.subscriptions'::regclass,
       'public.exchange_rates'::regclass, 'subtrack_private.import_receipts'::regclass
     )$$,
  $$values ('workspaces'), ('settings'), ('categories'), ('subscriptions'),
    ('exchange_rates'), ('subtrack_private.import_receipts')$$,
  'every owned relation enables row-level security'
);
select ok(
  (select count(*) = 6
   from pg_catalog.pg_index
   where indisprimary
     and pg_catalog.pg_get_indexdef(indexrelid, 1, true) = 'user_id'
     and indrelid in (
       'public.workspaces'::regclass, 'public.settings'::regclass,
       'public.categories'::regclass, 'public.subscriptions'::regclass,
       'public.exchange_rates'::regclass, 'subtrack_private.import_receipts'::regclass
     )),
  'all six owned relations have indexed ownership keys'
);
select ok(
  exists (
    select 1 from pg_catalog.pg_index
    where indrelid = 'public.subscriptions'::regclass
      and indisvalid
      and pg_catalog.pg_get_indexdef(indexrelid, 1, true) = 'user_id'
      and pg_catalog.pg_get_indexdef(indexrelid, 2, true) = 'category_id'
  ),
  'the subscription category foreign key has an ownership-aware index'
);
select ok(
  exists (
    select 1 from pg_catalog.pg_index
    where indrelid = 'public.exchange_rates'::regclass
      and indisvalid
      and pg_catalog.pg_get_indexdef(indexrelid, 1, true) = 'user_id'
      and pg_catalog.pg_get_indexdef(indexrelid, 2, true) = 'base_currency'
  ),
  'the exchange-rate settings foreign key has an ownership-aware index'
);
select ok(
  not exists (
    select 1
    from unnest(array[
      'public.workspaces', 'public.settings', 'public.categories',
      'public.subscriptions', 'public.exchange_rates', 'subtrack_private.import_receipts'
    ]) as relations(relation)
    where has_any_column_privilege('authenticated', relation, 'INSERT')
       or has_any_column_privilege('authenticated', relation, 'UPDATE')
       or has_table_privilege('authenticated', relation, 'DELETE, TRUNCATE, TRIGGER')
       or has_any_column_privilege('anon', relation, 'SELECT, INSERT, UPDATE')
       or has_table_privilege('anon', relation, 'DELETE, TRUNCATE, TRIGGER')
  ),
  'browser roles have no direct mutation permissions and anon has no reads'
);
select ok(
  not has_schema_privilege('authenticated', 'subtrack_private', 'USAGE')
    and not has_any_column_privilege('authenticated', 'subtrack_private.import_receipts', 'SELECT'),
  'import receipts are unavailable to authenticated browser clients'
);
select ok(
  (select count(*) = 9
     and bool_and(has_function_privilege('authenticated', p.oid, 'EXECUTE'))
     and bool_and(not has_function_privilege('anon', p.oid, 'EXECUTE'))
   from pg_catalog.pg_proc p
   where p.pronamespace = 'public'::regnamespace and p.proname in (
     'initialize_workspace', 'read_workspace_snapshot', 'create_subscription',
     'update_subscription', 'delete_subscription', 'change_subscription_status',
     'update_settings', 'set_exchange_rate', 'remove_exchange_rate'
   )),
  'all nine browser RPCs are restricted to signed-in callers'
);
select ok(
  (select count(*) > 0 and bool_and(
      not r.rolsuper and not r.rolbypassrls and not r.rolcreaterole and not r.rolcanlogin
        and not pg_has_role('authenticated', r.oid, 'MEMBER')
        and not pg_has_role('anon', r.oid, 'MEMBER')
        and 'search_path=""' = any (p.proconfig)
    )
   from pg_catalog.pg_proc p
   join pg_catalog.pg_roles r on p.proowner = r.oid
   where p.pronamespace in ('public'::regnamespace, 'subtrack_private'::regnamespace)
     and p.prosecdef and p.proname in (
       'initialize_workspace', 'create_subscription', 'update_subscription',
       'delete_subscription', 'change_subscription_status', 'update_settings',
       'set_exchange_rate', 'remove_exchange_rate'
     )),
  'mutation definer functions use restricted ownership and a fixed empty search path'
);

insert into auth.users (id, email, aud, role)
values
  ('a3000000-0000-4000-8000-000000000001', 'integrity-a@example.test', 'authenticated', 'authenticated'),
  ('a3000000-0000-4000-8000-000000000002', 'integrity-b@example.test', 'authenticated', 'authenticated');

set local role authenticated;
set local request.jwt.claims = '{"sub":"a3000000-0000-4000-8000-000000000001","role":"authenticated"}';

select is(public.initialize_workspace() ->> 'ok', 'true', 'account A is initialized for the limits fixture');

set local request.jwt.claims = '{"sub":"a3000000-0000-4000-8000-000000000002","role":"authenticated"}';

select is(public.initialize_workspace() ->> 'ok', 'true', 'account B is initialized independently');
select is(
  public.create_subscription(
    'b3000000-0000-4000-8000-000000000002', 0,
    '{"name":"Account B original","amountMinor":"0","currency":"IDR","billingFrequency":"yearly","firstBillingDate":"2024-02-29","categoryId":"other"}'
  ) ->> 'ok',
  'true', 'account B stores a free subscription independently'
);

reset role;

insert into public.categories (user_id, category_id, name, color, icon)
select 'a3000000-0000-4000-8000-000000000001', 'fixture-' || n,
       'Fixture category ' || n, '#123456', 'shapes'
from generate_series(1, 90) as series(n);

select is(
  (select count(*) from public.categories
   where user_id = 'a3000000-0000-4000-8000-000000000001'),
  100::bigint, 'an owner can store the full 100-category limit'
);
select throws_ok(
  $$insert into public.categories (user_id, category_id, name, color, icon)
    values ('a3000000-0000-4000-8000-000000000001', 'fixture-over-limit', 'Fixture overflow', '#123456', 'shapes')$$,
  '23514', null, 'the database rejects the 101st category'
);

insert into public.subscriptions (
  user_id, id, name, amount_minor, currency, billing_frequency, first_billing_date, category_id
)
select 'a3000000-0000-4000-8000-000000000001',
       ('b3010000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
       'Fixture subscription ' || n, 0, 'IDR', 'weekly', date '2024-01-31', 'other'
from generate_series(1, 1999) as series(n);

select throws_ok(
  $$insert into public.subscriptions
      (user_id, id, name, amount_minor, currency, billing_frequency, first_billing_date, category_id)
    values
      ('a3000000-0000-4000-8000-000000000002', 'b3000000-0000-4000-8000-000000000011',
       'Foreign category fixture', 100, 'IDR', 'monthly', date '2024-01-31', 'fixture-1')$$,
  '23503', null, 'the composite foreign key disallows even privileged cross-owner category references'
);
select throws_ok(
  $$insert into public.exchange_rates (user_id, source_currency, base_currency, rate)
    values ('a3000000-0000-4000-8000-000000000001', 'EUR', 'GBP', '1.25')$$,
  '23503', null, 'an exchange rate must reference its own workspace base currency'
);

set local role authenticated;
set local request.jwt.claims = '{"sub":"a3000000-0000-4000-8000-000000000001","role":"authenticated"}';

select is(
  public.create_subscription(
    'b3000000-0000-4000-8000-000000000004', 0,
    '{"name":"At the workspace limit","amountMinor":"0","currency":"IDR","billingFrequency":"monthly","firstBillingDate":"2024-01-31","categoryId":"other"}'
  ) ->> 'ok',
  'true', 'a signed-in owner can store the 2000th subscription'
);
select is(
  (select count(*) from public.subscriptions),
  2000::bigint, 'all 2000 rows are readable to their owner'
);
select is(
  public.create_subscription(
    'b3000000-0000-4000-8000-000000000005', 1,
    '{"name":"Above the workspace limit","amountMinor":"0","currency":"IDR","billingFrequency":"monthly","firstBillingDate":"2024-01-31","categoryId":"other"}'
  ) ->> 'ok',
  'false', 'a signed-in owner cannot store a 2001st subscription'
);
select is(
  (select revision from public.workspaces),
  1::bigint, 'a rejected write at the limit leaves the committed revision intact'
);
select is(
  public.delete_subscription('b3000000-0000-4000-8000-000000000004', 2) ->> 'code',
  'conflict', 'a mismatched revision cannot delete an existing subscription'
);
select is(
  public.delete_subscription('b3000000-0000-4000-8000-000000000004', 1) ->> 'workspaceRevision',
  '2', 'deleting at the current row revision advances the workspace revision'
);
select is(
  public.set_exchange_rate(2, 'EUR', '1.230000000000') ->> 'ok',
  'true', 'manual rates are available for an active workspace'
);
select is(
  public.remove_exchange_rate(3, 'EUR') ->> 'workspaceRevision',
  '4', 'the rate removal advances the workspace revision'
);
select is(
  (select count(*) from public.exchange_rates),
  0::bigint, 'a removed rate is absent from the workspace'
);
select is(
  public.set_exchange_rate(4, 'EUR', '1.230000000000') ->> 'ok',
  'true', 'a persisted rate is available to exercise account deletion'
);

reset role;

insert into subtrack_private.import_receipts
  (user_id, request_id, payload_hash, workspace_revision, subscription_count, category_count)
values
  ('a3000000-0000-4000-8000-000000000001', 'c3000000-0000-4000-8000-000000000001', repeat('a', 64), 5, 1999, 100),
  ('a3000000-0000-4000-8000-000000000002', 'c3000000-0000-4000-8000-000000000001', repeat('b', 64), 1, 1, 10);

update public.workspaces set status = 'deleting' where user_id = 'a3000000-0000-4000-8000-000000000001';

set local role authenticated;

select is(
  public.read_workspace_snapshot() ->> 'code',
  'forbidden', 'a deleting workspace cannot be read using its account identity'
);
select is(
  public.delete_subscription('b3010000-0000-4000-8000-000000000001', 1) ->> 'code',
  'forbidden', 'a deleting workspace rejects ordinary mutations'
);

reset role;

delete from auth.users where id = 'a3000000-0000-4000-8000-000000000001';

select is(
  (select sum(row_count)::bigint from (
     select count(*) as row_count from public.workspaces where user_id = 'a3000000-0000-4000-8000-000000000001'
     union all
     select count(*) from public.settings where user_id = 'a3000000-0000-4000-8000-000000000001'
     union all
     select count(*) from public.categories where user_id = 'a3000000-0000-4000-8000-000000000001'
     union all
     select count(*) from public.subscriptions where user_id = 'a3000000-0000-4000-8000-000000000001'
     union all
     select count(*) from public.exchange_rates where user_id = 'a3000000-0000-4000-8000-000000000001'
     union all
     select count(*) from subtrack_private.import_receipts where user_id = 'a3000000-0000-4000-8000-000000000001'
   ) as counts),
  0::bigint, 'deleting the Auth identity cascades across all owned rows and receipts'
);

set local role authenticated;

select is(
  public.initialize_workspace() ->> 'ok',
  'false', 'the old identity cannot recreate the deleted workspace'
);

set local request.jwt.claims = '{"sub":"a3000000-0000-4000-8000-000000000002","role":"authenticated"}';

select is(
  public.read_workspace_snapshot() #>> '{snapshot,subscriptions,0,name}',
  'Account B original', 'deleting A leaves the other account and its subscription available'
);

select * from finish();
rollback;
