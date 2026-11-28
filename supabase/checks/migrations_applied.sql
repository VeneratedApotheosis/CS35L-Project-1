-- Check the live database matches supabase/migrations/ (#352).
--
-- Read-only: it changes nothing, so it is safe on the live project.
-- Paste it into the Supabase SQL Editor and run it. Every row should say ok = true.
-- A false row names the migration to run (in the SQL Editor, in file order).
-- The last rows list any table in public without row-level security; there should be none.

with
fn as (
  select p.proname, pg_get_function_identity_arguments(p.oid) as args, pg_get_functiondef(p.oid) as def
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
),
trg as (
  select t.tgname, c.relname, n.nspname
  from pg_trigger t
  join pg_class c on c.oid = t.tgrelid
  join pg_namespace n on n.oid = c.relnamespace
  where not t.tgisinternal
),
tbl as (
  select c.relname, c.relrowsecurity
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r'
),
col as (
  select table_name, column_name, is_nullable
  from information_schema.columns
  where table_schema = 'public'
),
pol as (
  select tablename, policyname from pg_policies where schemaname = 'public'
),
checks(migration, item, ok) as (
  values
  -- 20261104_01_initial_schema.sql
  ('20261104_01', 'profiles, habits, activity_logs exist',
    (select count(*) = 3 from tbl where relname in ('profiles', 'habits', 'activity_logs'))),
  ('20261104_01', 'RLS on profiles, habits, activity_logs',
    (select bool_and(relrowsecurity) from tbl where relname in ('profiles', 'habits', 'activity_logs'))),

  -- user_signup_deletion_functions.sql
  ('user_signup_deletion', 'handle_new_user() exists',
    exists (select from fn where proname = 'handle_new_user')),
  ('user_signup_deletion', 'trigger on_auth_user_created on auth.users',
    exists (select from trg where tgname = 'on_auth_user_created' and nspname = 'auth' and relname = 'users')),
  ('user_signup_deletion', 'delete_my_account() exists',
    exists (select from fn where proname = 'delete_my_account')),

  -- 20261104_02_profile_timezone.sql
  ('20261104_02', 'profiles.timezone exists',
    exists (select from col where table_name = 'profiles' and column_name = 'timezone')),
  ('20261104_02', 'habits.timezone and habits.end_date dropped',
    not exists (select from col where table_name = 'habits' and column_name in ('timezone', 'end_date'))),
  ('20261104_02', 'habits.num_periods is nullable',
    exists (select from col where table_name = 'habits' and column_name = 'num_periods' and is_nullable = 'YES')),
  ('20261104_02', 'trigger validate_profile_timezone_trigger',
    exists (select from trg where tgname = 'validate_profile_timezone_trigger')),

  -- 20261104_03_lock_habit_goals.sql
  ('20261104_03', 'activity_logs cannot be updated by users',
    not has_table_privilege('authenticated', 'public.activity_logs', 'UPDATE')
    and not exists (select from information_schema.column_privileges
      where table_schema = 'public' and table_name = 'activity_logs'
        and grantee in ('anon', 'authenticated') and privilege_type = 'UPDATE')),

  -- 20261111_01_lock_all_habit_columns.sql
  ('20261111_01', 'no habits column can be updated by users',
    not has_table_privilege('authenticated', 'public.habits', 'UPDATE')
    and not exists (select from information_schema.column_privileges
      where table_schema = 'public' and table_name = 'habits'
        and grantee in ('anon', 'authenticated') and privilege_type = 'UPDATE')),

  -- 20261117_01_shared_habit_tables.sql
  ('20261117_01', 'shared_habits, shared_habit_members, shared_habit_logs exist',
    (select count(*) = 3 from tbl where relname in ('shared_habits', 'shared_habit_members', 'shared_habit_logs'))),
  ('20261117_01', 'RLS on the shared tables',
    (select bool_and(relrowsecurity) from tbl where relname in ('shared_habits', 'shared_habit_members', 'shared_habit_logs'))),

  -- 20261117_02_shared_habit_policies.sql
  ('20261117_02', 'is_shared_habit_member(uuid) exists',
    exists (select from fn where proname = 'is_shared_habit_member')),
  ('20261117_02', 'policies on shared_habits and shared_habit_logs',
    exists (select from pol where tablename = 'shared_habits')
    and exists (select from pol where tablename = 'shared_habit_logs')),

  -- 20261117_03_shared_habit_functions.sql
  ('20261117_03', 'shared habit functions exist',
    (select count(distinct proname) = 8 from fn where proname in (
      'add_shared_habit_owner', 'check_member_cap', 'check_max_members', 'shared_habit_preview',
      'join_shared_habit', 'shared_habit_members_info', 'shared_habit_member_logs',
      'transfer_shared_habit_ownership'))),
  ('20261117_03', 'triggers add_shared_habit_owner, check_member_cap, check_max_members',
    (select count(distinct tgname) = 3 from trg where tgname in (
      'add_shared_habit_owner', 'check_member_cap', 'check_max_members'))),

  -- 20261117_04_delete_account_shared_habits.sql
  ('20261117_04', 'delete_my_account() handles shared habits',
    exists (select from fn where proname = 'delete_my_account' and def ilike '%shared_habit%')),

  -- 20261119_01_serialize_shared_membership.sql
  ('20261119_01', 'delete_shared_habit_member(uuid, uuid, boolean) exists',
    exists (select from fn where proname = 'delete_shared_habit_member')),
  ('20261119_01', 'policy "members: leave or remove" dropped',
    not exists (select from pol where tablename = 'shared_habit_members' and policyname = 'members: leave or remove')),
  ('20261119_01', 'shared_habit_members cannot be deleted directly',
    not has_table_privilege('authenticated', 'public.shared_habit_members', 'DELETE')),

  -- 20261120_01_shared_habit_management.sql
  ('20261120_01', 'shared_habits.management_locked exists',
    exists (select from col where table_name = 'shared_habits' and column_name = 'management_locked')),
  ('20261120_01', 'triggers remember_shared_habit_start, guard_shared_habit_edit, guard_shared_habit_code',
    (select count(distinct tgname) = 3 from trg where tgname in (
      'remember_shared_habit_start', 'guard_shared_habit_edit', 'guard_shared_habit_code'))),
  ('20261120_01', 'old trigger lock_started_shared_habit dropped',
    not exists (select from trg where tgname = 'lock_started_shared_habit')),

  -- 20261124_01_user_badges.sql
  ('20261124_01', 'user_badges exists with RLS on',
    exists (select from tbl where relname = 'user_badges' and relrowsecurity)),
  ('20261124_01', 'user_badges.seen_at exists',
    exists (select from col where table_name = 'user_badges' and column_name = 'seen_at')),
  ('20261124_01', 'award_badges(text[]) exists',
    exists (select from fn where proname = 'award_badges')),
  ('20261124_01', 'three policies on user_badges',
    (select count(*) = 3 from pol where tablename = 'user_badges'))
)
select migration, item, coalesce(ok, false) as ok from checks
union all
select 'every table', 'RLS off on public.' || relname, false from tbl where not relrowsecurity
order by ok, migration;
