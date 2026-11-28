# Database Migrations

All database schema changes must be saved as SQL migration files in `supabase/migrations/`.

## Naming Convention

**Filename format:** `YYYYMMDD_NN_description.sql`

- `YYYYMMDD`: Date the migration was created.
- `NN`: Two-digit sequence number indicating the order of migrations created that day, starting at `01`.
- `description`: Short, descriptive name in snake_case.

Examples:
- `20261104_01_initial_schema.sql`
- `20261104_02_profile_timezone.sql`
- `20261104_03_lock_habit_goals.sql`

Migration files must be applied in filename order. Never reuse a sequence number or modify an already-applied migration; create a new migration for subsequent changes.

## Workflow

- Database changes are currently applied manually through the Supabase SQL Editor.
- Every schema change applied to Supabase must also be saved in the repository.
- Adding a migration file to GitHub does not automatically execute it in Supabase.
- Existing migrations should not be rerun against the shared database.
- If the project adopts the Supabase CLI later, migration filenames will need to follow its timestamp-based naming convention.
## Checking the live database

`supabase/checks/migrations_applied.sql` checks that every migration is applied. It only reads, so it is safe on the live project.

1. Open the Supabase SQL Editor and run the whole file.
2. Every row should say `ok = true`. Failed rows sort first, and each names its migration.
3. Rows starting `every table` are tables in `public` with row-level security off. There should be none.
4. For a failed row, run that migration's file in the SQL Editor, then run the check again.

When you add a migration, add a row for it to the check.

## Setting up a new Supabase project

Only for your own project; the team's project is already set up. Run the files in this order. `user_signup_deletion_functions.sql` has no date, and it goes second because later files replace `delete_my_account()`.

1. `20261104_01_initial_schema.sql`
2. `user_signup_deletion_functions.sql`
3. The rest in filename order, from `20261104_02_profile_timezone.sql` to the newest.

Then run the check above.
