begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(58);

create function pg_temp.subscription_input(p_extra jsonb default '{}'::jsonb)
returns jsonb
language sql immutable
set search_path = ''
as $$
  select '{
    "name": "Synthetic benchmark",
    "amountMinor": "9007199254740991",
    "currency": "JPY",
    "billingFrequency": "monthly",
    "firstBillingDate": "2024-02-29",
    "categoryId": "productivity",
    "paymentMethod": "Fixture label",
    "websiteUrl": "https://example.test"
  }'::jsonb || p_extra;
$$;

insert into auth.users (id, email, aud, role)
values
  ('a2000000-0000-4000-8000-000000000001', 'rpc-a@example.test', 'authenticated', 'authenticated'),
  ('a2000000-0000-4000-8000-000000000002', 'rpc-b@example.test', 'authenticated', 'authenticated');

set local role anon;
set local request.jwt.claims = '{"role":"anon"}';

select throws_ok(
  $$select public.set_exchange_rate(0, 'USD', '1.1')$$,
  '42501', null, 'anonymous callers cannot execute a mutation RPC'
);

set local role authenticated;
set local request.jwt.claims = '{"sub":"a2000000-0000-4000-8000-000000000001","role":"authenticated"}';

select is(public.initialize_workspace() ->> 'ok', 'true', 'account A is initialized');
select is(
  public.create_subscription(
    'b2000000-0000-4000-8000-000000000001', 0, pg_temp.subscription_input()
  ) -> 'subscriptionRevision',
  '1'::jsonb, 'creating a subscription returns its initial row revision'
);
select is(
  public.read_workspace_snapshot() ->> 'workspaceRevision',
  '1', 'a successful create advances the workspace revision'
);

set local timezone = 'Pacific/Apia';

select is(
  public.read_workspace_snapshot() #> '{snapshot,subscriptions,0,amountMinor}',
  '"9007199254740991"'::jsonb, 'the maximum safe amount round-trips as an exact string'
);
select is(
  public.read_workspace_snapshot() #>> '{snapshot,subscriptions,0,firstBillingDate}',
  '2024-02-29', 'a leap-day billing anchor stays a date in a positive-offset timezone'
);

set local timezone = 'America/New_York';

select is(
  public.read_workspace_snapshot() #>> '{snapshot,subscriptions,0,firstBillingDate}',
  '2024-02-29', 'the leap-day anchor stays the same in a negative-offset timezone'
);
select is(
  public.read_workspace_snapshot() #> '{subscriptionRevisions,b2000000-0000-4000-8000-000000000001}',
  '1'::jsonb, 'the coherent snapshot exposes the revision with the persisted row'
);
select throws_ok(
  $$update public.subscriptions set name = 'Direct update' where id = 'b2000000-0000-4000-8000-000000000001'$$,
  '42501', null, 'an authenticated user cannot write directly to its own subscription'
);

set local request.jwt.claims = '{"sub":"a2000000-0000-4000-8000-000000000002","role":"authenticated"}';

select is(public.initialize_workspace() ->> 'ok', 'true', 'account B is initialized');
select is(
  public.create_subscription(
    'b2000000-0000-4000-8000-000000000001', 0,
    pg_temp.subscription_input('{"name":"Account B subscription","amountMinor":"1"}')
  ) ->> 'ok',
  'true', 'accounts may independently use the same subscription identifier'
);
select is(
  public.create_subscription(
    'b2000000-0000-4000-8000-000000000002', 1,
    pg_temp.subscription_input('{"name":"Account B only","amountMinor":"2","firstBillingDate":"2024-01-31"}')
  ) ->> 'ok',
  'true', 'account B can create a separate record with a month-end anchor'
);
select is(
  (select first_billing_date::text from public.subscriptions
   where id = 'b2000000-0000-4000-8000-000000000002'),
  '2024-01-31', 'the persisted date retains its original month-end day'
);
select is(
  (select count(*) from public.subscriptions
   where user_id = 'a2000000-0000-4000-8000-000000000001'),
  0::bigint, 'account B cannot read account A subscriptions'
);

reset role;

insert into public.categories (user_id, category_id, name, color, icon)
values ('a2000000-0000-4000-8000-000000000002', 'account-b-category', 'Account B category', '#123456', 'shapes');

set local role authenticated;
set local request.jwt.claims = '{"sub":"a2000000-0000-4000-8000-000000000001","role":"authenticated"}';

select is(
  (select count(*) from public.subscriptions
   where user_id = 'a2000000-0000-4000-8000-000000000002'),
  0::bigint, 'account A cannot read account B subscriptions'
);
select is(
  public.update_subscription(
    'b2000000-0000-4000-8000-000000000002', 1, '{"name":"Unauthorized change"}'
  ) ->> 'ok',
  'false', 'account A cannot update a subscription only account B owns'
);
select is(
  public.delete_subscription('b2000000-0000-4000-8000-000000000002', 1) ->> 'ok',
  'false', 'account A cannot delete a subscription only account B owns'
);
select is(
  public.create_subscription(
    'b2000000-0000-4000-8000-000000000003', 1,
    pg_temp.subscription_input('{"categoryId":"account-b-category"}')
  ) ->> 'code',
  'validation', 'a subscription cannot reference a category belonging to another owner'
);
select is(
  public.create_subscription(
    'b2000000-0000-4000-8000-000000000003', 1,
    pg_temp.subscription_input('{"userId":"a2000000-0000-4000-8000-000000000002"}')
  ) ->> 'code',
  'validation', 'a create payload cannot supply ownership fields'
);
select is(
  public.create_subscription(
    'b2000000-0000-4000-8000-000000000003', 0, pg_temp.subscription_input()
  ) ->> 'code',
  'conflict', 'creation with an outdated workspace revision reports a conflict'
);
select is(
  public.create_subscription(
    'b2000000-0000-4000-8000-000000000001', 1, pg_temp.subscription_input()
  ) ->> 'ok',
  'false', 'a duplicate identifier is rejected for the same owner'
);
select is(
  public.create_subscription(
    'b2000000-0000-4000-8000-000000000003', 1,
    pg_temp.subscription_input('{"amountMinor":"9007199254740992"}')
  ) ->> 'code',
  'validation', 'creation rejects a minor-unit value outside the safe integer range'
);
select is(
  public.create_subscription(
    'b2000000-0000-4000-8000-000000000003', 1,
    pg_temp.subscription_input('{"amountMinor":"-1"}')
  ) ->> 'code',
  'validation', 'creation rejects negative amounts'
);
select is(
  public.create_subscription(
    'b2000000-0000-4000-8000-000000000003', 1,
    pg_temp.subscription_input('{"amountMinor":"1.1"}')
  ) ->> 'code',
  'validation', 'creation rejects fractional minor units without rounding'
);
select is(
  public.create_subscription(
    'b2000000-0000-4000-8000-000000000003', 1,
    pg_temp.subscription_input('{"currency":"ZZZ"}')
  ) ->> 'code',
  'validation', 'creation rejects an unsupported currency'
);
select is(
  public.create_subscription(
    'b2000000-0000-4000-8000-000000000003', 1,
    pg_temp.subscription_input('{"firstBillingDate":"2023-02-29"}')
  ) ->> 'code',
  'validation', 'creation rejects an invalid instance of a leap-day anchor'
);
select is(
  public.create_subscription(
    'b2000000-0000-4000-8000-000000000003', 1,
    pg_temp.subscription_input('{"websiteUrl":"ftp://example.test"}')
  ) ->> 'code',
  'validation', 'creation rejects unsupported website URL schemes'
);
select is(
  public.create_subscription(
    'b2000000-0000-4000-8000-000000000003', 1,
    pg_temp.subscription_input() - 'billingFrequency'
  ) ->> 'code',
  'validation', 'creation requires a billing frequency'
);
select is(
  public.create_subscription(
    'b2000000-0000-4000-8000-000000000003', 1,
    pg_temp.subscription_input('{"billingFrequency":"daily"}')
  ) ->> 'code',
  'validation', 'creation rejects unsupported billing frequencies'
);
select is(
  public.create_subscription(
    'b2000000-0000-4000-8000-000000000003', 1,
    pg_temp.subscription_input('{"status":"pending"}')
  ) ->> 'code',
  'validation', 'creation rejects unsupported subscription statuses'
);
select is(
  public.create_subscription(
    'b2000000-0000-4000-8000-000000000003', 1,
    pg_temp.subscription_input('{"name":"   "}')
  ) ->> 'code',
  'validation', 'creation rejects whitespace-only names'
);
select is(
  public.create_subscription(
    'b2000000-0000-4000-8000-000000000003', 1,
    pg_temp.subscription_input(jsonb_build_object('notes', repeat('x', 1001)))
  ) ->> 'code',
  'validation', 'creation rejects notes longer than 1000 characters'
);
select is(
  public.create_subscription(
    'b2000000-0000-4000-8000-000000000003', 1,
    pg_temp.subscription_input('{"websiteUrl":"https://demo@example.test"}')
  ) ->> 'code',
  'validation', 'creation rejects website URLs with embedded credentials'
);
select is(
  public.create_subscription(
    'b2000000-0000-4000-8000-000000000003', 1,
    pg_temp.subscription_input('{"paymentMethod":"4111 1111 1111 1111"}')
  ) ->> 'code',
  'validation', 'creation rejects a recognizable synthetic card number in a payment label'
);
select is(
  public.create_subscription(
    'b2000000-0000-4000-8000-000000000003', 1,
    pg_temp.subscription_input('{"amountMinor":1}')
  ) ->> 'code',
  'validation', 'the mutation boundary requires the exact decimal-string format'
);
select is(
  public.read_workspace_snapshot() ->> 'workspaceRevision',
  '1', 'rejected create operations leave the original workspace revision intact'
);
select is(
  public.update_subscription(
    'b2000000-0000-4000-8000-000000000001', 1, '{"name":"Edited subscription","paymentMethod":null}'
  ) ->> 'subscriptionRevision',
  '2', 'valid edits advance the row revision'
);
select is(
  public.read_workspace_snapshot() #> '{snapshot,subscriptions,0,paymentMethod}',
  null::jsonb, 'a null optional field removes it from the portable snapshot'
);
select is(
  public.update_subscription(
    'b2000000-0000-4000-8000-000000000001', 1, '{"name":"Stale edit"}'
  ) ->> 'code',
  'conflict', 'a stale row revision cannot overwrite an accepted edit'
);
select is(
  public.update_subscription(
    'b2000000-0000-4000-8000-000000000001', 2, '{"currency":"USD"}'
  ) ->> 'code',
  'validation', 'changing the minor-unit precision requires an explicit replacement amount'
);
select is(
  public.change_subscription_status('b2000000-0000-4000-8000-000000000001', 2, 'paused') ->> 'ok',
  'true', 'the caller can change its own subscription status'
);
select is(
  public.read_workspace_snapshot() #>> '{snapshot,subscriptions,0,status}',
  'paused', 'the status and revision are committed before the next snapshot'
);
select is(
  public.set_exchange_rate(3, 'EUR', '999999999999.123456789012') ->> 'ok',
  'true', 'a manual rate accepts the complete supported decimal width'
);
select is(
  public.read_workspace_snapshot() #> '{snapshot,settings,exchangeRates,EUR}',
  '"999999999999.123456789012"'::jsonb, 'the API retains every manual-rate digit'
);
select is(
  public.set_exchange_rate(4, 'USD', '0.1234567890123') ->> 'code',
  'validation', 'excess manual-rate precision is rejected before persistence'
);
select is(
  public.set_exchange_rate(4, 'IDR', '1') ->> 'code',
  'validation', 'a workspace cannot store an identity rate'
);
select is(
  public.update_settings(3, '{"baseCurrency":"GBP"}') ->> 'code',
  'conflict', 'a stale workspace revision cannot change domain settings'
);
select is(
  public.update_settings(4, '{"baseCurrency":"GBP","weekStart":"friday"}') ->> 'code',
  'validation', 'an invalid combined settings change is rejected'
);
select is(
  public.read_workspace_snapshot() #> '{snapshot,settings}',
  '{"baseCurrency":"IDR","exchangeRates":{"EUR":"999999999999.123456789012"}}'::jsonb,
  'the rejected settings change kept the old currency and exact rate'
);
select is(
  public.update_settings(4, '{"baseCurrency":"GBP","weekStart":"monday"}') ->> 'ok',
  'true', 'the caller can atomically change its base currency and week start'
);
select is(
  public.read_workspace_snapshot() #> '{snapshot,settings}',
  '{"baseCurrency":"GBP","weekStart":"monday","exchangeRates":{}}'::jsonb,
  'changing the base currency invalidates rates and stores the new week start'
);
select is(
  public.read_workspace_snapshot() #>> '{snapshot,subscriptions,0,currency}',
  'JPY', 'changing the base currency preserves original subscription currency'
);

select is(
  public.update_subscription(
    'b2000000-0000-4000-8000-000000000001', 3, '{"websiteUrl":"https://example.test/receipts"}'
  ) ->> 'ok',
  'true', 'a standard HTTPS hostname is valid for a Connected subscription'
);
select is(
  public.update_subscription(
    'b2000000-0000-4000-8000-000000000001', 6, '{"websiteUrl":"https://例.example/receipts"}'
  ) ->> 'code',
  'validation', 'internationalized hostnames require normalization before Connected writes'
);
select is(
  public.delete_subscription('b2000000-0000-4000-8000-000000000001', 6) ->> 'workspaceRevision',
  '7', 'delete the original row before creating a replacement with its portable ID'
);
select is(
  public.create_subscription(
    'b2000000-0000-4000-8000-000000000001', 7,
    pg_temp.subscription_input('{"name":"Replacement subscription"}')
  ) ->> 'subscriptionRevision',
  '8', 'a replacement receives the next workspace revision as its row revision'
);
select is(
  public.update_subscription(
    'b2000000-0000-4000-8000-000000000001', 6, '{"name":"Stale edit"}'
  ) ->> 'code',
  'conflict', 'an edit from an earlier incarnation leaves the replacement intact'
);
select is(
  public.delete_subscription('b2000000-0000-4000-8000-000000000001', 6) ->> 'code',
  'conflict', 'a delete from an earlier incarnation leaves the replacement intact'
);

select * from finish();
rollback;
