# Habit Garden: Backend Design

How the Node backend is built: what it does, how a request flows, the routes it exposes and the rules behind every number the app shows. For the big picture, see [design.md](../design.md). For tables and access rules, see [the database design](../database/design.md). For screens, see [the screens](../frontend/screens.md).

---

## Contents

- [1. Status](#1-status)
- [2. Role](#2-role)
- [3. Auth and Supabase access](#3-auth-and-supabase-access)
- [4. Folder layout](#4-folder-layout)
- [5. Request flow](#5-request-flow)
- [6. Endpoints](#6-endpoints)
- [7. Validation, errors and logging](#7-validation-errors-and-logging)
- [8. Calculation rules](#8-calculation-rules)
- [9. Configuration](#9-configuration)
- [10. Testing](#10-testing)
- [11. Deployment](#11-deployment)
- [12. Open items](#12-open-items)

---

## 1. Status

| Item | State |
| --- | --- |
| Project layout, per-request Supabase client, `requireAuth`, `validate`, error handler | Built (#143) |
| `GET`, `PATCH` and `DELETE /me` | Built (#131, #257) |
| `POST /habits` | Built (#129) |
| `GET /habits` and `GET /habits/:id`, with `stats` | Built (#130, #199, #200) |
| `DELETE /habits/:id` | Built (#255) |
| Calculations in `domain/` (periods, progress, streak, growth, health, badges) | Built (#191 to #194) |
| Logging rules in `domain/logging.ts`, and the stats and dashboard shapes in `domain/stats.ts` and `domain/dashboard.ts` | Built, see sections 6.3 to 6.5 |
| `POST` and `DELETE` for logs | Built (#196, #197) |
| `GET /dashboard` | Built (#201) |
| Achievement badges: `GET /me/badges`, `GET /me/badges/unseen`, `POST /me/badges/seen` and `new_badges` | Built (#250), see sections 6.7 and 8.12 |
| `GET /me/history` | Built (#254), see section 6.8 |
| Shared habits: create, list and detail | Built (#268), using group calculations (#267) |
| Shared habits: preview and join | Built (#269), see section 6.6 |
| Shared habits: logging | Built (#270), see section 6.6 |
| Shared habits: leave, remove and transfer | Built (#271), see section 6.6 |
| Shared habits: edit, invite code and delete | Built (#272), see section 6.6 |
| Tests (vitest) and CI | Built, see section 10 |
| Deployment | Test deploy on Render, final hosting open (sections 11 and 12) |

The code follows the layout in section 4. Spots that are still provisional are marked `[PLACEHOLDER]` in the code.

---

## 2. Role

The backend sits between the frontend and Supabase. For how the three parts connect, see [design.md](../design.md).

**It does:**
- Verify the user's token on every request.
- Validate requests and apply the rules: start date, current period, timezone.
- Do all calculations (section 8).
- Read and write the database as the signed-in user, so Row Level Security stays in force.

**It does not:**
- Render screens or hold UI state.
- Store data or define tables. The schema, policies and triggers are in [the database design](../database/design.md).
- Use an admin key.

A rule lives in one place: business rules are here, not copied into the frontend.

---

## 3. Auth and Supabase access

- **Auth flow.** The frontend signs in with Supabase and gets a token. It sends `Authorization: Bearer <token>`. The backend verifies the token on every route except `/health`.
- **No valid token gets 401.** The token is checked with `supabase.auth.getUser`. The request is never served with an elevated key.
- **Client.** A per-request Supabase client built with the publishable key and the user's token, so RLS applies.
- **No admin client.** The secret key is not used. One would be added only for a real job with no user, such as a scheduled task, and each use would need a comment saying why RLS can't be used.
- **Delete account** is a database function (`delete_my_account`), called as the user.
- **Shared habits** need a few `security definer` database functions (invite preview, join, member names, member log counts, leave or remove, ownership transfer), because a non-member cannot read a habit and a member cannot read other members' logs under RLS. The backend still calls them as the user. See [the database design](../database/design.md#8-shared-habits).
- **Achievement badges** are stored through the `award_badges` database function, which the backend also calls as the user.
- **Edge functions** are on hold.
- **Only `lib/supabase.ts` creates clients.**

---

## 4. Folder layout

```
backend/src/
  server.ts            starts the app
  app.ts               builds the Express app: middleware and routes
  config/env.ts        reads and validates env vars in one place
  lib/                 supabase.ts (the only createClient), logger, errors, pagination, logPrivacy
  middleware/          requireAuth, validate, errorHandler, inviteRateLimit
  routes/              one file per resource: health, me, habits, logs, sharedHabits,
                       dashboard, badges, history
  services/            the logic for each route, talks to Supabase: habits, habitLogs, logs,
                       profile, dashboard, history, achievements, sharedHabits,
                       sharedHabitJoin, sharedHabitMembers, sharedHabitManagement
  domain/              pure rules: dates, periods, logging, progress, growth, badges, plants,
                       stats, dashboard, history, sharedHabits, and achievements/
  test/                fakeSupabase.ts and shared test helpers
backend/scripts/       live and local checks that need a real Supabase project (see backend/README.md)
```

Test files sit next to the code they test: `*.test.ts`, and `*.http.test.ts` for route tests.

- `domain/` has no Express or Supabase imports. Plain input, plain output, so it is easy to test.
- There is no separate `controllers/` layer. A route file reads the request and calls a service.

---

## 5. Request flow

1. The request arrives and is logged (method, path, status, time). The `authorization` header is never logged. CORS and JSON body parsing run next.
2. `requireAuth`, applied by each route except `/health`, verifies the token and attaches the user and a Supabase client for them to `res.locals`. No valid token gets 401. It runs before `validate`, so a bad token gets 401 even when the body is also bad.
3. `validate` checks the body, params and query with zod. Bad input gets 400.
4. The route calls a service.
5. The service builds the per-request Supabase client, reads or writes, and uses `domain/` for any calculation.
6. The result is sent as JSON (or as 204 with no body). Any thrown error goes to `errorHandler`, which returns the error shape in section 7. A path that matches no route gets 404 `not_found`.

---

## 6. Endpoints

All routes except `/health` need a valid token. Each new endpoint gets its own issue.

| Route | Purpose | Issue |
| --- | --- | --- |
| `GET /health` | Liveness check | Built |
| `GET /me` | Signed-in user: `id`, `email`, `display_name`, `avatar_url` and `timezone` | Built (#131) |
| `PATCH /me` | Update display name and timezone | Built (#131) |
| `DELETE /me` | Delete the signed-in user's account and everything they own. Returns 204 | Built (#257) |
| `POST /habits` | Create a habit | Built (#129) |
| `GET /habits` | List own habits, each with short `stats` | Built (#130, #199) |
| `GET /habits/:id` | Get one habit with full `stats` | Built (#130, #200) |
| `DELETE /habits/:id` | Delete a habit and its logs. Returns 204 | Built (#255) |
| `POST /habits/:id/logs` | Add a log, current period only | Built (#196) |
| `DELETE /habits/:id/logs/:logId` | Delete a log | Built (#197) |
| `GET /dashboard` | Overall view across all personal habits | Built (#201) |
| Delete account | `DELETE /me` calls `delete_my_account` | Built (#257) |
| `GET /me/badges`, `GET /me/badges/unseen`, `POST /me/badges/seen` | Achievement badges, see section 6.7 | Built (#250) |
| `GET /me/history` | Finished habits for the History tab, see section 6.8 | Built (#254) |
| Shared habit routes | Create, list, detail, preview, join, logging, leave, remove, transfer, edit, invite code and delete; see section 6.6 | Built (#268–#272) |

Routes have no version prefix. A path parameter that is not a UUID gets 400. There is no route to edit a personal habit, because personal habits cannot be edited after creation (see [design.md](../design.md#3-rules-that-cut-across-layers)).

### 6.1 Create a habit

`POST /habits` body:

| Field | Rule |
| --- | --- |
| `name` | Required, 1 to 100 characters |
| `description` | Optional, up to 500 characters. `null` counts as left out |
| `plant_type` | One of `pothos`, `peace_lily`, `pilea`, `snake_plant`, `kimberly_queen`, `lily`, `rose`, `monstera`, `philodendron`, `lotus` (the plants the app draws; issue #155). The backend checks it, and the list must match the frontend's |
| `target_count` | 1 to 50 |
| `interval_count` | 1 to 365 |
| `interval_unit` | `day`, `week` or `month` |
| `num_periods` | 1 to 52, required. Indefinite habits are out of scope |
| `start_date` | Optional. Today or later. Defaults to today in the user's timezone |

- The body accepts only these fields. Any other field gets 400.
- A start date in the past gets 400.
- `owner_id` is the signed-in user. It is never read from the body.
- The response is 201 with the saved habit (`id`, `owner_id`, `name`, `description`, `plant_type`, `target_count`, `interval_count`, `interval_unit`, `num_periods`, `start_date`, `created_at`) and `new_badges` (section 6.7).
- The limits match the database constraints, except `plant_type`, which has no database constraint on personal habits (editing a shared habit does check it in the database).
- A database error on insert is returned as a generic 500, not mapped to a 400 yet.

Deleting a habit: `DELETE /habits/:id` permanently removes the caller's habit
and its logs through the existing database cascade. Returns 204 with no body.
A missing habit or another user's habit returns 404. Unlike deleting an
individual log, deleting the whole habit is allowed regardless of its period
or expiry state. The request uses the user's token and the existing delete policy.

### 6.2 Profile

`GET /me` returns `{ id, email, display_name, avatar_url, timezone }`. `PATCH /me` takes `display_name` (1 to 50 characters, trimmed) and `timezone`, an IANA name such as `America/Los_Angeles`, or `null` to clear it. At least one of the two is required, and no other field is accepted. Invalid names get 400, and the database trigger also rejects them. While the timezone is unset, the backend uses UTC. The response is 200 with the same shape as `GET /me` plus `new_badges` (section 6.7). A missing profile gets 404.

### 6.3 Logs

`POST /habits/:id/logs` takes an optional body `{ "occurred_on": "2026-11-05" }`. The date must be a real calendar date written `YYYY-MM-DD`, and no other field is accepted. With no body, or no date, the log is for today in the user's timezone. The rules are in section 8.1 and live in `domain/logging.ts`.

| Case | Result |
| --- | --- |
| Today, or an earlier day in the current period | 201 |
| A date in the future | 400 |
| A date in an earlier period, which is locked | 400 |
| Any date on an expired habit | 400 |
| A habit that has not started, for today | 201, and the log counts toward the first period |
| A habit that has not started, for any other day | 400 |
| Another user's habit, or no such habit | 404 |

The response is `{ "log": { id, habit_id, occurred_on }, "stats": <short stats>, "new_badges": [...] }`. The stats come with it so the app can move the bar and grow the plant from one response. `new_badges` is described in section 6.7.

`DELETE /habits/:id/logs/:logId` deletes a log in the current period and returns `{ "stats": <short stats> }` with 200. Before the start, the current period is the first one, so a log added early can be deleted. A log in an earlier period, or on an expired habit, gets 400, because those periods are locked. A missing log, or a log on another user's habit, gets 404.

The checks are in the backend only. The database does not check the date window, so a direct database call could add a log for any date (see [the database design](../database/design.md#31-row-policies)). The check and the write are separate requests, so a log added right at a period boundary can be accepted for the period that has just ended.

### 6.4 Stats

Stats are calculated by the rules in section 8 whenever they are asked for, and nothing is stored. Dates are `YYYY-MM-DD`, and rates are numbers from 0 to 1 (or `null` when there is nothing to calculate yet). There are three shapes, one for each screen that needs numbers:

| Shape | Returned by | For |
| --- | --- | --- |
| Short `stats` | `GET /habits`, and after a log is added or deleted | The Garden's plants |
| Full `stats` | `GET /habits/:id` | The Details page |
| Dashboard | `GET /dashboard` (section 6.5) | The Dashboard |

The list reads the logs of the whole page in one query, not one per habit.

**Short `stats`.** `GET /habits` adds it to every habit:

| Field | Meaning |
| --- | --- |
| `state` | `not_started`, `active` or `expired` |
| `current_period` | `number`, `total`, `start`, `end` (the first day of the next period), `count` and `target`. Before the start it is the first period, and after the end it is the last one |
| `overall_progress` | Rule 8.3, or `null` for a habit with no end |
| `stage` | Growth stage, 1 to 4 (rule 8.7) |
| `health` | `healthy`, `slightly_wilted` or `wilted` (rule 8.8) |
| `badge` | `gold`, `silver`, `bronze` or `none` once the habit has expired, otherwise `null` (rule 8.9) |
| `final_progress`, `final_consistency` | The final rates (#251). `null` until the habit expires |

**Full `stats`.** `GET /habits/:id` adds it, for the Details page. It has everything above plus:

| Field | Meaning |
| --- | --- |
| `end_date` | The first day after the last period, or `null` |
| `consistency` | `successful`, `completed` and `rate` (rule 8.4) |
| `streak` | Rule 8.6 |
| `periods` | Every period with `number`, `start`, `end`, `count`, `target`, `met` and `status` (`completed`, `current` or `upcoming`) |
| `log_days` | One entry per day that has logs, oldest first, as `{ date, count }`, for the calendar |
| `current_period_logs` | The logs that can still be deleted, as `{ id, occurred_on }`. Empty once the habit has expired |

`GET /habits` returns `{ habits, total, limit, offset }`, newest first (by `created_at`, then `id`). It takes `limit` (1 to 100, default 50), `offset` (default 0) and `status`; any other query parameter gets 400.
`status=active|finished|both` filters by the caller's local date;
the default is `both`. Active includes not-yet-started habits.
Filtering happens before offset/limit pagination, and `total` counts matches.
Because end dates are calculated rather than stored, the backend scans habit
metadata in batches, then loads logs only for the requested page.

### 6.5 Dashboard

`GET /dashboard` returns the overall view across all of the user's personal habits, calculated with the user's profile timezone. It reads every habit and all their logs in one go, with no paging. Shared habits are not included.

| Field | Meaning |
| --- | --- |
| `active_count` | Habits that have not expired, including ones not started yet |
| `overall_consistency` | Rule 8.5, or `null` until a habit has finished a period |
| `best_streak` | `{ id, name, streak }` for the active habit with the longest streak, or `null` when every streak is 0 |
| `habits` | Every active habit with `id`, `name`, `plant_type`, `state`, `streak`, `consistency`, `health`, `stage` (1 to 4, from overall progress) and `period` (`{ count, target, end }` for the period that holds today, or the first period before the start; `end` is the first day after it), longest streak first (ties by name) |
| `needs_attention` | The same entries for active habits whose plant is not healthy, wilted first (ties by name). A missed last period always makes the plant at least slightly wilted, so this covers both |
| `finished` | Expired habits with `id`, `name`, `plant_type`, `end_date`, `progress`, `consistency`, `badge` and `stage` (the final growth stage), most recently ended first. A badge of `none` means the habit failed |
| `daily` | `{ date, count }` for every day from the Monday three weeks before this week's Monday up to today (22 to 28 days, oldest first): the logs on all of the user's habits that day, 0 for none. Drives the activity chart |

### 6.6 Shared habits

Create, list and detail (#268), invite preview and joining (#269), logging (#270), leave, removal and transfer (#271), and editing, invite management and deletion (#272) are built. All routes need a token and return the error shape in section 7. The tables and functions behind them are in [the database design](../database/design.md#8-shared-habits), and the group rules are in [8.11](#811-shared-habits).

| Route | Purpose |
| --- | --- |
| `POST /shared-habits` | Create a shared habit. The owner becomes its first member |
| `GET /shared-habits` | List the shared habits the user is in, each with short group stats |
| `GET /shared-habits/:id` | One shared habit with the group stats, every member's summary and the caller's own full stats |
| `PATCH /shared-habits/:id` | The owner edits it, within the rules below |
| `DELETE /shared-habits/:id` | The owner deletes the habit and everything in it |
| `GET /shared-habits/join/:code` | What the join screen shows for a code: name, goal, dates, owner, places left |
| `POST /shared-habits/join/:code` | Join with a code |
| `POST /shared-habits/:id/logs` | Add a log for the caller |
| `DELETE /shared-habits/:id/logs/:logId` | Delete one of the caller's logs |
| `DELETE /shared-habits/:id/members/me` | Leave. The owner cannot leave until they transfer ownership |
| `DELETE /shared-habits/:id/members/:userId` | The owner removes a member |
| `POST /shared-habits/:id/transfer` | The owner hands ownership to a member |
| `POST /shared-habits/:id/code` and `DELETE /shared-habits/:id/code` | The owner regenerates the join code, or closes joining |

**Implemented response contract (#268).** Create returns the saved habit with
HTTP 201. List accepts `limit` (1 to 100, default 50), `offset`, and `status` (`active`, `finished`, or `both`, the default) and returns
`{ habits, total, limit, offset }`; each habit includes group `stats`. Since #279 the list is ordered by `created_at`, then `id`, ascending, so older cards stay first as pages load. It also returns `member_count`, caller-only short `own_stats`, and membership-local `own_today`, computed from the same member/log snapshot. Garden cards need no per-habit detail requests. No member names or exact log dates are added to the list. The status filter uses the group state (including not-yet-started habits as active), filters before pagination, and reports the filtered total. Calculating filtered results currently scans accessible habits and their current member statistics.
Detail returns the habit, group `stats`, `members`, `own_stats`, and `own_today` (#277). `own_today` is the server date in the caller's saved membership timezone, so the logging form never substitutes the group date or a later profile timezone change.
Group stats include `today`, `state`, `overall_progress`, `stage`,
`health_rate`, `health`, `end_date`, and `current_period`. The current-period
count is the average member count against the per-member target; it may be fractional.
There is no group streak or badge. Member summaries include `user_id`,
`display_name`, `avatar_url`, `is_owner`, `overall_progress`,
`current_period_count`, `streak`, and `health`.
Only `own_stats` contains detailed logs. Aggregate per-day RPC results remain
inside the backend. The caller's full stats use the membership timezone snapshot. Both short and full `own_stats` include the caller's badge and final progress/consistency after their own local end date, using the same rules as personal habits; these fields are null beforehand. Group completion and the finished filter wait until all current members have reached the end date. Members who leave lose access and no longer contribute to group statistics; their logs remain stored. The full shared target applies to each member, including someone who joined later during the pre-start joining window.

**Invite visibility.** Every current member may invite others; `join_code`
is intentionally returned to members in list/detail and to the owner on create.
The existing database read policy also permits members to read it directly.

**Privacy limitation requiring a database follow-up.** The Express response
does not expose other members' exact log dates. However,
`shared_habit_member_logs` is executable directly by authenticated members and
returns daily dates/counts. The stronger “dates never leave the backend” guarantee
is not currently enforced by Supabase. Enforcing it requires a redesigned summary
RPC or a separately authorized server-only path; hiding fields in Express alone
cannot fix it. Single-day period summaries can also reveal daily activity.

**List implementation limits.** Member lookups run for at most four habits at
once, in list order. This still uses per-habit RPCs; batching is a follow-up.
Counts are deliberately expanded to reuse existing domain calculations, so memory
and CPU scale with total logs. A count-aware calculation API is a follow-up.
If membership disappears between queries, the list omits that habit; database
failures still fail the request. `total` reflects the initial list query, so a
concurrent departure can produce a short page.

**Frontend integration.** Group `current_period.count` may be fractional.
The frontend ProgressBar accepts a fractional count and fills the last pill by
the fraction. Rounding the API value would discard information.

**Creating.** The body has the same goal fields as a personal habit (section 6.1) plus `join_by` (a `YYYY-MM-DD` date, required) and `max_members`. `start_date` must be today or later. `join_by` must be between today and `start_date`. `max_members` is from 2 to 50. The calling user's timezone is copied to their member row. Unlike `POST /habits`, the response has no `new_badges`.

**Editing (owner only).** Edits and invite code management lock as soon as any current member reaches the start date in their saved membership timezone. This uses the latest member-local date; group stats and completion still use the earliest member-local date, and personal logging uses the member's own date. PATCH takes any nonempty subset of the editable fields (`name`, `description`, `plant_type`, `target_count`, `interval_count`, `interval_unit`, `num_periods`, `start_date`, `join_by`, `max_members`) and returns the updated habit with 200. A missing or non-owner habit returns 404; invalid fields and state restrictions return 400. Description may be set to null.

| State | What can change |
| --- | --- |
| Owner is the only member, before the start | Everything: goal, dates, `join_by`, `max_members`, name, description, plant |
| Multiple current members, before the start | Name, description, plant, `join_by` and `max_members` (not below the member count). The goal and start date are locked |
| After the start | Nothing |

`join_by` must be no earlier than the latest member-local date and no later than `start_date` when the dates are changed. Changing it never reopens a closed code. Allowing `join_by` after another member joins is an explicit decision that clarifies the shorter field list in issue #272. The owner may regenerate or close joining only before any member reaches the start; regeneration returns `{ join_code }`, closing returns 204. Deletion returns 204 and is allowed at any time, including after expiry; it cascades members and logs.

Migration `20261120_01_shared_habit_management.sql` enforces these restrictions for direct Supabase updates as well as Express. Updates lock the habit row before the trigger checks membership, so a simultaneous join, leave or transfer cannot invalidate its state check. If a member who has reached the start leaves, is removed, or deletes their account, a membership deletion trigger permanently records that start before removing their timezone snapshot. The lock cannot be cleared through authenticated table updates. On first application, existing habits whose start date has arrived anywhere in the world are conservatively locked because prior departed members have no retained timezone history; this can lock an existing habit before its current members reach the start. Apply the migration before running these endpoints.

**Invite endpoints (#269).** Preview returns the database preview fields (`name`, `description`, `plant_type`, `target_count`, `interval_count`, `interval_unit`, `num_periods`, `start_date`, `join_by`, `owner_display_name`, `member_count`, `max_members`) plus
`places_left`. A code is 32 hexadecimal characters, accepted in any letter case. Unknown, malformed, closed, and expired previews return the same
404. Dates use the caller's profile timezone. POST returns `{ id }` with 200,
including repeat joins. The database row lock enforces the member cap atomically;
Express maps not-found/closed to 404, full to 409, and joining ended to 400.
Unexpected failures return a generic 500.

Both routes share a fixed-window budget of 20 requests per minute per verified
user, including successful and malformed attempts. Excess requests return 429
(code `rate_limited`) and `Retry-After`. The limiter also returns 429 for new users while it already tracks 10,000 of them. [PLACEHOLDER] This limiter is process-local and resets on
restart; shared storage is required for multiple replicas. Direct Supabase RPC
calls bypass this Express limiter, so it is not database-wide guessing protection.
Tests simulate cap-race RPC outcomes; actual locking requires a live database check.

**Joining.** The join screen first calls the preview route, which returns nothing for a wrong, closed or expired code and never says which. Joining succeeds only while the joiner's own local date is on or before `join_by`, the habit is not full, and no current member has reached the start date. The database preview and join functions both enforce the start boundary and deadline; an existing member's repeat join remains a no-op. Preview is a point-in-time read, so a concurrent join, closure, or date boundary can make a later join fail; the locked join operation is authoritative.

**Leaving and removal.** A member leaves with their past logs kept. Group numbers cover current members only. The owner can remove a member, which counts as that member leaving. The owner transfers ownership first if they want to leave. Deleting the habit removes every member and log.

The leave and removal DELETE routes return 204. A non-member or missing habit returns 404; a missing removal target returns 404. A non-owner cannot use the removal route (403), and the owner cannot remove themselves or leave before transferring (400). `POST /shared-habits/:id/transfer` accepts `{ "user_id": "<member UUID>" }` and returns 204; a non-owner member gets 403 and a non-member target gets 400. Transfer to the current owner is a no-op. The database checks membership and ownership inside the deletion and transfer RPCs after taking the habit lock.

**Membership concurrency:** Once migration `20261119_01_serialize_shared_membership.sql` is applied, leave/removal and ownership transfer both lock the shared habit row before checking authorization and membership. Direct authenticated table deletion is revoked. Account deletion also locks the caller's existing shared habits in id order before choosing successors and cascading. The live script exercises both launch orders, but scheduling delays alone do not prove that requests waited concurrently. Controlled two-session checks on a disposable local database confirmed lock waits for both orderings of leave and removal versus transfer, as well as both orderings of account deletion versus transfer.


**Logging.** The same rules as section 8.1, with two differences: nobody can log before the start date, and a member only ever adds or deletes their own logs. The optional POST body and date validation match personal logging. The caller's saved membership timezone determines today, the current period, and expiry; group stats use the earliest member date. POST returns `{ log, stats, own_stats, own_today }` (201), where `log` is `{ id, shared_habit_id, user_id, occurred_on }`; DELETE returns `{ stats, own_stats, own_today }` (200). `stats` is the group block and `own_stats` is the caller's short stats plus their current `streak` (#277), so the member row can update immediately. These extra response fields are additive. Missing habits, memberships, and other members' logs return 404. Shared logs do not count toward achievement badges (section 8.12), so these responses have no `new_badges`.

The database policies enforce ownership and membership for inserts, but do not enforce date windows on direct database calls. The checks and write are separate requests, so a concurrent membership change or period boundary can affect a request, and a successful write followed by a failed stats read can return 500 despite the write. Transactional enforcement would require a database follow-up. Live database verification of RLS and concurrency is still needed.

**Stats.** The list gives each shared habit the group `stats` block, `member_count`, and the caller's short `own_stats` (the short block from 6.4). The detail gives the group `stats` block, a `members` list with each member's summary (`display_name`, `is_owner`, overall progress, current period count, streak and health, each on that member's own date) and the caller's own full stats. Other members' exact log dates are excluded from Express responses; see the direct-RPC privacy limitation above.

### 6.7 Achievement badges

The account-wide badges from [badges-ideas.md](../badges-ideas.md). The rules are in [8.12](#812-achievement-badges), and the full plan is in [badges-plan.md](../badges-plan.md).

| Route | Purpose |
| --- | --- |
| `GET /me/badges` | The whole badge book. Runs a check first, so badges earned by time passing (a habit expiring) are stored before they are shown |
| `GET /me/badges/unseen` | Runs a check and returns `{ badges }`: earned badges whose "Badge earned" moment has not been shown. The app calls it once on load |
| `POST /me/badges/seen` | Body `{ ids }`, 1 to 100 badge ids. Sets `seen_at` on those that are still unseen. Returns 204 |

`GET /me/badges` returns `earned_count`, `visible_count`, `chapters` and `unseen` (ids). Each chapter has an `id`, a `title` and its `badges` in list order. Each badge has:

| Field | Meaning |
| --- | --- |
| `id`, `name`, `description`, `tier`, `secret` | From the catalog. `tier` is `bronze`, `silver`, `gold` or `platinum` |
| `state` | `earned` (stored in `user_badges`), `in_progress` (a count badge with some progress) or `locked` |
| `progress` | `{ count, target }`, with the count capped at the target (an earned badge shows `count` equal to `target`). `null` in `new_badges` and in `GET /me/badges/unseen`, which are built from the stored rows alone |
| `earned_at` | When it was stored, or `null` |

`POST /habits/:id/logs`, `POST /habits` and `PATCH /me` also return `new_badges`: the badges that request earned, in the same shape with `state: "earned"`. The app shows them right away. `POST /me/badges/seen` accepts only a body of `{ ids }`; each id is lowercase letters, digits and hyphens, up to 64 characters.

Secret badges are left out until earned, and the `secret` chapter is missing until then. So `visible_count` never gives away how many exist. Icons are not sent: the frontend maps each id to an icon.

---

### 6.8 Habit history

`GET /me/history` returns the caller's finished personal and currently joined shared habits for the History tab and Badges' Habit finishes section (#342) ([habit-history-plan.md](../frontend/habit-history-plan.md)). Like the Dashboard it reads every habit and log, because the level filter, the sort and the summary all need each result before a page is cut. Personal and shared rows are combined before filtering, sorting and pagination. Shared completion waits until the group's earliest member-local date reaches the end; the caller's membership timezone is used for their result. A departed member loses access and is omitted even if membership disappears during the read. Shared rows have `shared: true`, the caller's finishing level and final numbers, and the group's stage/health. Other members' log dates are never returned by this endpoint. Reading shared results currently pages through accessible habits and uses bounded batches of member/count RPC reads; this is not a constant-cost aggregate query.

Query: `limit` (1 to 100, default 20), `offset` (default 0), `level` (`gold`, `silver`, `bronze` or `none`, optional) and `sort` (`newest`, the default, `oldest` or `best`). Any other query parameter gets 400. Newest and oldest order by end date, then name. Best orders by level, then final progress, then newest.

It returns `{ summary, habits, total, limit, offset }`. `total` counts the habits that match the filter. The `summary` always covers every finished habit: `finished`, `by_level` (a count per level), `total_logs`, `average_final_progress` (null with none) and `next_end_date` (the soonest end among running habits, for the empty state). Each habit has its fields plus:

| Field | Meaning |
| --- | --- |
| `end_date`, `last_day` | The first day after the last period, and the last day itself |
| `badge` | The level reached, rule 8.9 |
| `final_progress`, `final_consistency` | The final rates |
| `periods_met`, `periods_total` | Met periods out of completed periods |
| `total_logs` | Every personal log, or only the caller's in-run shared logs |
| `best_streak` | The longest run of met periods (`bestStreak` in `domain/progress.ts`, shared with the achievements) |
| `stage`, `health` | The personal plant, or the group plant for a shared result |
| `shared` | `true` for a shared result; absent on personal rows for compatibility |

## 7. Validation, errors and logging

- **Validation.** zod schemas, one per request, applied by the `validate` middleware. Bodies and query strings are strict: an unknown field gets 400. The message lists each problem as `part.field: reason`.
- **Error shape.** Every error is `{ "error": { "code": "...", "message": "..." } }`. Codes are short strings such as `unauthorized`, `validation_failed`, `not_found`, `forbidden`, `rate_limited`, `shared_habit_full`, `shared_habit_join_ended`, `bad_request` (a malformed JSON body or another client error raised by Express) and `internal_error`.
- **Status codes.** 400 bad input, 401 no valid token, 403 not allowed (a shared-habit member who is not the owner), 404 not found or not yours (including a path that matches no route), 409 shared habit full, 429 too many invite requests, 500 unexpected. Another user's habit returns 404, the same as a missing one.
- **Logging.** Invite codes in request paths are redacted, URL query strings are omitted, and Referer and cookie headers are redacted. Unexpected invite RPC failures log only the operation and a valid SQLSTATE; raw error text and payloads are omitted because they can echo codes. Unhandled invite errors also omit raw exceptions. Each request is logged. The `authorization` header and tokens are never logged. The logger is pino, and `LOG_LEVEL` sets its level (default `info`).

---

## 8. Calculation rules

All calculations live in the backend, in `domain/`. Dates use Luxon, which handles IANA timezones. Only habits and activity logs are stored. Progress, consistency, streaks, health, growth and badges are calculated from them whenever they are shown, so they can't go out of sync.

### 8.1 Periods and logging

- A habit has a **target count**, a **recurring period** (interval and unit), a **number of periods** and a **start date**. The user picks the start date: today or later.
- The **timezone** belongs to the user's profile, not the habit. "Today" and period boundaries use it.
- **End date** = start + (number of periods × interval). It is computed, not stored.
- Period *k* covers **[start + k × interval, start + (k+1) × interval)**. Boundaries fall at midnight in the user's timezone. Month periods always count from the original start date, and the day is clamped to the end of a shorter month.
- Each log stores the **date the activity happened** (`occurred_on`, a local date) and the time it was logged.
- Users can log any date in the **current period**, up to and including today. Future dates are not allowed.
- A habit that **has not started yet** can be logged for today only. That log is dated before the start date, and it counts toward the first period. The same goes for deleting it. Any other date gets 400.
- The first period is the one shown as "this period" before the start, and the last one is shown after the end.
- Several logs on the same day are allowed, with no cap.
- Users can delete logs in the current period. Logs are never edited. To fix one, delete it and add it again.
- A period **locks when it ends**. Locked periods are final. Logs in them can be neither added nor deleted.
- Only the backend enforces these rules. The database does not check dates.

### 8.2 Current period progress

- Progress = logs this period ÷ target.
- The bar caps at 100%, but the count can exceed the target (4/3).

### 8.3 Overall progress

- Total target = target count × number of periods.
- Overall progress = min(100%, total logs ÷ total target).
- Extra logs in one period make up for shortfalls in another.
- It determines plant growth.

Example (gym 3 times a week for 4 weeks): 5 + 1 + 4 + 2 = 12 of 12, so 100%.

### 8.4 Consistency

- Consistency = successful completed periods ÷ completed periods.
- A period is **successful** if its target was met.
- The current period is excluded.

Example: 5/3 yes, 1/3 no, 4/3 yes, 2/3 no, so 50%.

### 8.5 Overall consistency

The average of each active habit's consistency, leaving out habits with no completed period. It shows "—" when none has finished a period.

### 8.6 Streaks

- Consecutive successful completed periods, per habit.
- A missed period resets the streak to 0.
- **The current period counts once its target is met.** Until then it does not break the streak.
- There is no combined streak across habits.

### 8.7 Plant growth

| Stage | Overall progress |
| --- | --- |
| 1 | 0 to 24% |
| 2 | 25 to 49% |
| 3 | 50 to 74% |
| 4 | 75 to 100% |

There are four stages, the same as the frontend plant engine. The backend sends only the stage number. The plant's look comes from a seed that the frontend makes by hashing the habit id, so the backend stores and sends no seed and has no generator version. Growth never reverses as time passes, and a plant can reach stage 4 before the end date. Deleting a log in the current period lowers progress, so it can lower the stage again.

### 8.8 Plant health

Health % = successful periods ÷ completed periods, over the **last 4 completed periods** (fewer early on).

| State | Health % |
| --- | --- |
| Healthy | 80 to 100% |
| Slightly wilted | 50 to 79% |
| Wilted | 0 to 49% |

There are three states, and the frontend draws all three with one shared wilt look. Plants are healthy by default before the first period ends, and recover as later goals are met. With 4 periods in the window, one miss (3/4 = 75%) makes the plant slightly wilted.

### 8.9 Completion and badges

- A habit **expires** when its end date passes. Final stats are calculated then. Expired habits accept no new logs.
- Each habit earns at most one badge, at the highest level reached:

| Badge | Requirement |
| --- | --- |
| Gold | Overall progress = 100% and consistency ≥ 80% |
| Silver | Overall progress = 100% |
| Bronze | Overall progress ≥ 60% |
| None | Overall progress < 60% |

With 4 periods, 80% consistency means no misses (3/4 = 75%).

### 8.10 Scope

`num_periods` is required by the backend for now. What is out of scope for the whole app is listed in [design.md](../design.md#6-out-of-scope).

### 8.11 Shared habits

The rules for the group numbers. Each member's own numbers use sections 8.2 to 8.9 unchanged, with the shared goal and the member's own logs.

- **Periods are calendar dates, the same for everyone.** Period *k* covers the same dates for every member, and a member logs by their own local date.
- **The group's "today" is the earliest local date among the current members.** Each member's timezone is the copy saved when they joined, so a profile change later cannot move it. A period counts as completed for the group once that date has passed it, which is when the westernmost member's day has ended. Group numbers use this `today`, and each member's own numbers use their own.
- **Group progress** is the average of the members' overall progress, each already capped at 100%. A member who never logs counts as 0. The growth stage uses the thresholds in 8.7.
- **Group health** is the average of the members' health rates (met periods over completed periods, over the last four), turned into a state with the thresholds in 8.8. The three labels are not averaged.
- **Leaving.** A member who leaves drops out of the averages and their past logs are kept, so the stage can rise or fall when someone leaves.
- **Completion.** The habit expires when the group's `today` reaches the end date. Each member gets their own badge from their own progress and consistency (8.9). The group has no badge.
- **Visibility.** Members see names and progress summaries. The exact log dates of other members are used for the calculation and never returned by Express. Direct RPC access currently violates the stronger intended privacy guarantee; see section 6.6.

### 8.12 Achievement badges

Account-wide badges on top of the per-habit results in 8.9. The list is [badges-ideas.md](../badges-ideas.md), and the plan is [badges-plan.md](../badges-plan.md).

- **Rules in code, earned facts in the database.** The catalog and rules are in `domain/achievements/`. Only the fact that a badge was earned is stored, in `user_badges` ([database design 2.4](../database/design.md#24-user_badges)).
- **Permanent.** A stored badge is never removed, even if the habit or log behind it is deleted. In-progress counts use the data that exists now, so they can go down.
- **Whole history.** Rules use what ever happened, such as the best streak a habit ever had, not only its current state. A check that runs late still awards the badge.
- **"Finish a habit"** means it expired with a Bronze or better. Hall of Fame counts every expired habit.
- **"At once"** means active on the same day: `start_date <= day < end date`, up to today.
- **Only personal habits count.** Shared habits and their logs are left out for now.
- **Badge collector badges** count earned badges, so the engine repeats them until nothing new is earned. A fifth badge earns Trophy Case in the same check.
- **When badges are checked.** On `GET /me/badges`, `GET /me/badges/unseen`, `POST /habits/:id/logs`, `POST /habits` and `PATCH /me`. The three writes add `new_badges` (badges this request stored) to their usual response. `PATCH /me` with a `display_name` also earns Personal Touch. A failed check is logged and gives `new_badges: []`, and never fails the write. The check reads every habit and log the user owns.
- **Storing.** New ids go to `award_badges`, which returns only the rows it inserted. A badge another request stored at the same moment is earned but not new for this request. The rows are read again, so it still counts as unseen until the app has shown it.

---

## 9. Configuration

| Variable | Purpose |
| --- | --- |
| `SUPABASE_URL` | Project URL |
| `SUPABASE_PUBLISHABLE_KEY` | Publishable key. Safe to expose |
| `PORT` | Positive integer. Defaults to 3000 |
| `FRONTEND_ORIGIN` | Allowed CORS origins, separated by commas, for example `http://localhost:5173,https://name.github.io`. The local frontend runs on port 5173. A trailing slash is removed from each, because a browser's origin never has one, and an origin has no path |

- `LOG_LEVEL` is optional and is not validated by `config/env.ts`. `lib/logger.ts` reads it directly, and the default is `info`.
- The file is `backend/.env`, loaded by `dotenv/config`.
- `config/env.ts` validates the four variables above at startup, so a missing `SUPABASE_URL` or `SUPABASE_PUBLISHABLE_KEY` fails with a clear message (`Invalid environment in backend/.env: ...`).
- The secret key is not used and is not in `.env.example`.

---

## 10. Testing

- Tests use vitest and supertest. Run them with `npm test` in `backend/`.
- They use a fake Supabase client (`src/test/fakeSupabase.ts`) and never touch the network or the real database. `vitest.config.ts` sets dummy Supabase variables, so no `.env` is needed.
- Pure rules in `domain/` are tested directly, and the routes have HTTP tests (`*.http.test.ts`).
- RLS, column grants, the timezone trigger and the shared-habit database functions are not covered by these tests. They need a live database. The scripts in `backend/scripts/` and `supabase/tests/` check them against an isolated local Supabase project, as described in `backend/README.md`, and the rest is checked by hand.
- CI (`.github/workflows/ci.yml`) runs `typecheck`, `lint`, `format:check`, `test` and `build` for the backend on every pull request and on pushes to `main`. Run them locally before opening a PR.

---

## 11. Deployment

The backend is a normal Node service: `npm run build`, then `npm start`. Set the variables from section 9 on the host. The test deploy runs on Render as a web service created by hand in the dashboard. `render.yaml` at the repo root records the same settings (Node 24, build `npm ci --include=dev && npm run build`, start `npm start`, health check `/health`, redeploy on each push to `main`). The build needs the dev dependencies, because `tsc` is one of them. Render sets `PORT`. The steps are in [DEPLOY.md](../dev/DEPLOY.md), and the hosting decision is in [design.md](../design.md#4-deployment).

---

## 12. Open items

| Item | Notes |
| --- | --- |
| Hosting for the backend | Test deploy on Render (section 11). The final choice is still open |
| Changing timezone mid-habit | Past `occurred_on` dates stay as stored. Not decided otherwise. For shared habits the member timezone copy is fixed when they join |
| Shared habits: join code guessing | The Express limiter on preview and join is process-local and does not cover direct database calls (section 6.6) |
| Shared habits: privacy of other members' log dates | Express hides them, but `shared_habit_member_logs` can still be called directly by a member (section 6.6) |
| Shared habits: cost of the list, detail and history | Per-habit database calls and expanded log counts, so cost grows with habits and logs (section 6.6) |
| Shared habits: group badges, group streak | Not decided |
| Shared habits: removing members | The owner can remove a member. They could remove weak members to raise the plant. Accepted for now |


### Shipped history and deletion checks (#281)

The completed Garden and History show finishing levels (`gold`, `silver`, `bronze`, `none`) computed from progress and consistency. These differ from the permanent achievement book served by `GET /me/badges`; adding shared finishing results does not add shared logs to the achievement replay engine. Badge notifications use `new_badges`, unseen and seen endpoints described in 6.7.

Personal deletion uses `DELETE /habits/:id` and cascades its activity. The app treats a missing personal habit as already deleted. Shared deletion uses `DELETE /shared-habits/:id`, is owner-only, and removes all memberships/logs; ordinary leave/removal preserves stored shared logs while excluding the departed member from current group statistics. `DELETE /me` uses the account deletion RPC: ownership is transferred to the earliest remaining shared member, or the shared habit is deleted if nobody remains, before the user's profile, personal habits, logs, memberships and earned achievements are removed. The app requires typing `DELETE`, signs out after success and clears account-scoped query data. Failed deletion leaves the session and confirmation intact.

Dashboard and logging documentation from #217 is already incorporated in sections 6.5 and 8.1. Personal logging uses the saved profile timezone; shared logging uses the fixed membership timezone, forbids pre-start logs and only changes the caller's logs. Current-period deletion/Undo and returned group stats remain as described in 6.6. Shared logging and membership changes invalidate combined history queries in addition to shared-habit data.
