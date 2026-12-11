begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(17);

insert into auth.users (id, email, aud, role)
values
  ('a1000000-0000-4000-8000-000000000001', 'workspace-a@example.test', 'authenticated', 'authenticated'),
  ('a1000000-0000-4000-8000-000000000002', 'workspace-b@example.test', 'authenticated', 'authenticated');

set local role anon;
set local request.jwt.claims = '{"role":"anon"}';

select throws_ok(
  'select user_id from public.workspaces',
  '42501', null, 'anonymous users cannot read workspace rows'
);
select throws_ok(
  'select public.initialize_workspace()',
  '42501', null, 'anonymous users cannot initialize a workspace'
);
select throws_ok(
  'select public.read_workspace_snapshot()',
  '42501', null, 'anonymous users cannot read a snapshot'
);

set local role authenticated;
set local request.jwt.claims = '{"sub":"a1000000-0000-4000-8000-000000000001","role":"authenticated"}';

select is(
  public.read_workspace_snapshot() ->> 'ok', 'false',
  'a signed-in account needs a workspace before reading a snapshot'
);
select is(
  public.initialize_workspace(),
  '{"ok":true,"workspaceRevision":0}'::jsonb,
  'initialization creates the caller workspace at revision zero'
);
select is(
  public.initialize_workspace(),
  '{"ok":true,"workspaceRevision":0}'::jsonb,
  'repeating initialization is idempotent'
);
select is(
  public.read_workspace_snapshot() ->> 'userId',
  'a1000000-0000-4000-8000-000000000001',
  'the snapshot identifies the verified caller'
);
select is(
  public.read_workspace_snapshot() #> '{snapshot,schemaVersion}',
  '1'::jsonb, 'the snapshot uses the existing portable schema version'
);
select is(
  public.read_workspace_snapshot() #>> '{snapshot,settings,baseCurrency}',
  'IDR', 'the workspace starts with the Guest default currency'
);
select is(
  coalesce(public.read_workspace_snapshot() #>> '{snapshot,settings,weekStart}', 'sunday'),
  'sunday', 'the workspace starts with the Guest default week start'
);
select is(
  public.read_workspace_snapshot() #> '{snapshot,subscriptions}',
  '[]'::jsonb, 'initialization creates no sample subscriptions'
);
select is(
  public.read_workspace_snapshot() #> '{snapshot,settings,exchangeRates}',
  '{}'::jsonb, 'initialization creates no exchange rates'
);
select set_eq(
  $$select category_id, name, color, icon::text from public.categories$$,
  $$values
    ('entertainment', 'Entertainment', '#8B5367', 'film'),
    ('music', 'Music', '#496491', 'music'),
    ('productivity', 'Productivity', '#426C59', 'briefcase'),
    ('ai-tools', 'AI Tools', '#71547B', 'sparkles'),
    ('development', 'Development', '#356A73', 'code'),
    ('infrastructure', 'Infrastructure', '#5E6A6D', 'server'),
    ('education', 'Education', '#8B5E3C', 'graduation-cap'),
    ('gaming', 'Gaming', '#A35241', 'gamepad-2'),
    ('lifestyle', 'Lifestyle', '#617343', 'heart'),
    ('other', 'Other', '#6B6259', 'shapes')$$,
  'workspace initialization uses the Guest category definitions'
);

set local request.jwt.claims = '{"sub":"a1000000-0000-4000-8000-000000000002","role":"authenticated"}';

select is(
  public.initialize_workspace() ->> 'ok', 'true',
  'a second account can initialize independently'
);
select results_eq(
  $$select user_id from public.workspaces$$,
  $$values ('a1000000-0000-4000-8000-000000000002'::uuid)$$,
  'account B can see only its own workspace'
);

set local request.jwt.claims = '{"sub":"a1000000-0000-4000-8000-000000000001","role":"authenticated"}';

select results_eq(
  $$select user_id from public.workspaces$$,
  $$values ('a1000000-0000-4000-8000-000000000001'::uuid)$$,
  'account A can see only its own workspace'
);
select is(
  (select count(*) from public.categories
   where user_id = 'a1000000-0000-4000-8000-000000000002'),
  0::bigint, 'account A cannot read account B categories'
);

select * from finish();
rollback;
