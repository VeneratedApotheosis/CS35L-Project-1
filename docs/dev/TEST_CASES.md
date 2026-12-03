# Test Cases

Part of the [Developer Guide](DEVELOPER.md). The test cases for each feature, and where each one is covered. Written for the final report (#351).

---

## Purpose

Read this file to see what is tested, how, and what is only checked by hand. When you add a feature or a test file, add its row here.

## What's in this file

- [1. How to run the tests](#1-how-to-run-the-tests)
- [2. Features](#2-features)
- [3. Test cases by feature](#3-test-cases-by-feature)
- [4. Cross-cutting checks](#4-cross-cutting-checks)
- [5. Gaps](#5-gaps)

---

## 1. How to run the tests

```bash
cd backend && npm test      # Vitest, fake Supabase client, no .env or network
cd frontend && npm test     # Vitest + Testing Library in jsdom, mocked fetch
```

Both run `vitest run`. CI (`.github/workflows/ci.yml`) also runs typecheck, lint and build for each, and `npm run format:check` for the backend.

| Kind | Where | What it uses |
|---|---|---|
| **Backend unit** | `backend/src/domain/**/*.test.ts`, `backend/src/lib/*.test.ts`, `backend/src/config/env.test.ts`, `backend/src/routes/{habits,me,sharedHabitManagement}.test.ts` | Pure functions: periods, progress, growth, badges, achievements, pagination, env and request validation |
| **Backend HTTP** | `backend/src/routes/*.http.test.ts`, `backend/src/lib/logPrivacy.http.test.ts`, `app.test.ts` | Supertest against the Express app with a fake Supabase client |
| **Frontend** | `frontend/src/**/*.test.ts(x)` | Renders pages and components with a mocked API. Vitest's default environment is `node`; a test that renders adds `// @vitest-environment jsdom` |
| **Frontend source checks** | `frontend/src/test/*.test.ts`, `styles/*.test.ts` | Read the CSS and token files and check the phone rules, touch targets, contrast and line weights; jsdom does not lay out CSS |
| **Local database** | `supabase/tests/shared_habit_management_local.py` | Destructive checks of the shared-habit management migration, run by hand against an isolated local Supabase in Docker (see [backend/README.md](../../backend/README.md)) |
| **Manual** | The check documents linked below | The real app, real database and real Google accounts |

Manual checks exist because Google sign-in, row-level security and the deploy cannot run in Vitest.

---

## 2. Features

`project/plan.md`, which held the original F1 to F12 list, is not in the repo, so this file uses its own numbering of what the app does today.

| ID | Feature |
|---|---|
| **F1** | Sign-in, sign-out and first sign-in setup |
| **F2** | Settings: timezone, display name, theme, Garden name tags, delete account |
| **F3** | Create a habit |
| **F4** | Log activity: today, an earlier day, undo, locked periods |
| **F5** | Garden and plants: growth, health, finished plants |
| **F6** | Habit details: stats, streak, calendar, delete habit |
| **F7** | Dashboard and History |
| **F8** | Badges: the book, earning, toasts, secret badges |
| **F9** | Shared habits: create, invite, join, log, manage |

---

## 3. Test cases by feature

### F1. Sign-in and sign-out

| Case | Covered by |
|---|---|
| Signed out, every page redirects to `/login` | `NavBar.test.tsx`, `AppShell.test.tsx`; manual: README step 4 |
| The Google button starts sign-in and shows an error on failure | `Login.test.tsx` |
| A signed-in user on `/login` goes to the Garden | `Login.test.tsx` |
| An invite sign-in returns to `/join` with its code and the base path | `AuthProvider.test.tsx` |
| First sign-in saves the browser's timezone before showing pages, and retries | `Settings.test.tsx` (timezone), `ProfileSetup.test.tsx` |
| Every API route needs a valid token: 401 without one or with a bad one | `app.test.ts`, each `*.http.test.ts` |
| A real Google sign-in creates a `profiles` row and survives a refresh | Manual: README step 4, [TIMEZONE_CHECK.md](TIMEZONE_CHECK.md) |

### F2. Settings

| Case | Covered by |
|---|---|
| A timezone change is saved, reloads, and changes "today" on the Garden | `Settings.test.tsx`, `me.http.test.ts` |
| An invalid timezone is rejected with 400 | `me.http.test.ts`, `me.test.ts` |
| Display name and profile details save | `ProfileDetails.test.tsx`, `me.http.test.ts` |
| The theme control switches without a profile save | `AppearanceSection.test.tsx`, `Settings.test.tsx` |
| Garden name tags are shown unless turned off, and the choice is remembered (`garden-name-tags` in localStorage) | `AppearanceSection.test.tsx`, `Garden.test.tsx` |
| Delete account needs the typed confirmation, deletes, then signs out | `Settings.test.tsx`, `me.http.test.ts` (`delete_my_account`) |
| Delete account removes the user's habits, logs and shared memberships | Manual: [LOG_STATS_CHECK.md](LOG_STATS_CHECK.md); migration `20261117_04` |

### F3. Create a habit

| Case | Covered by |
|---|---|
| Creates a habit owned by the user, starting today in their timezone | `habits.http.test.ts`, `CreateHabit.test.tsx` |
| Rejects a start date before today and a forged owner | `habits.http.test.ts`, `habits.test.ts` |
| Keeps entered values on a server failure, sends one request while pending | `CreateHabit.test.tsx` |
| Goal text and validation (target, interval, number of periods) | `goal.test.ts`, `habits.test.ts` |
| A habit cannot be edited after creation | `habits.http.test.ts` (no update route); migrations `20261104_03`, `20261111_01` |

### F4. Log activity

| Case | Covered by |
|---|---|
| Logs today in the user's timezone and returns the updated stats | `logs.http.test.ts`, `Garden.test.tsx` |
| Logs an earlier day in the current period; rejects future days | `logs.http.test.ts`, `LogDayDialog.test.tsx`, `logging.test.ts` |
| Rejects or refuses to delete logs in an earlier, locked period | `logs.http.test.ts`, `logging.test.ts` |
| Rejects logs on a finished habit; a habit not started can log today | `logs.http.test.ts`, `HabitDetails.test.tsx` |
| Undo removes only that log | `Garden.test.tsx`, `HabitDetails.test.tsx` |
| Hold to log on a plant; a quick click opens the card instead | `useHoldToLog.test.tsx`, `GardenShelves.test.tsx`, `Garden.test.tsx` |
| Logging past the target counts as 4/3 | `logs.http.test.ts`, `progress.test.ts` |
| Period boundaries for day, week and month habits | `periods.test.ts`, `dates.test.ts` |

### F5. Garden and plants

| Case | Covered by |
|---|---|
| Empty state with a create link; every habit as a plant on a shelf | `Garden.test.tsx`, `GardenShelves.test.tsx` |
| Paging, errors and retry keep earlier habits on screen | `Garden.test.tsx`, `pagination.test.ts` |
| Growth stage from progress, health from recent periods | `growth.test.ts`, `progress.test.ts`, `staged/growth.test.ts` |
| Each plant species draws every stage, wilts and shrinks | `pottedPlant/plants/**/*.test.tsx` (including `staged/emerge.test.tsx`, `shrink.test.tsx`, `wilt.test.tsx`, `accents.test.tsx`), `PlantCard.test.tsx`, `PottedPlant.test.tsx` |
| A plant's stage and health are the same in the Garden and on Details | `HabitPlant.test.tsx` |
| Pots and finishes | `pot.test.tsx`, `finishes.test.tsx`, `addingAFinish.test.tsx` |
| A finished plant shows its level medal | `GardenShelves.test.tsx`, `MedalIcon.test.tsx` |
| Hover card (name, what is left, streak, progress) appears only after a real mouse movement, not for a touch; click grows it into the card with the buttons, which closes on Escape or a press outside | `GardenShelves.test.tsx` (uses `moveMouse` from `@/test/mouse`) |
| Name tags under the plants, hidden in Settings | `Garden.test.tsx` |
| Shelf layout at each width | `gardenLayout.test.ts`, `gardenStyles.test.ts` |
| Real data: create, log and see the plant change | Manual: [GARDEN_CHECK.md](GARDEN_CHECK.md) |

### F6. Habit details

| Case | Covered by |
|---|---|
| Loads only the user's habit; 404 for someone else's or a bad id | `habits.http.test.ts`, `HabitDetails.test.tsx` |
| Period, streak, progress and Overall cards | `HabitDetails.test.tsx`, `ThisPeriodCard.test.tsx`, `OverallCard.test.tsx`, `HabitHeader.test.tsx`, `ProgressBar.test.tsx`, `stats.test.ts` |
| Activity calendar and log list | `ActivityCalendar.test.tsx`, `ActivityLog.test.tsx` |
| Delete habit asks first, deletes, and goes back to the Garden | `DeleteHabit.test.tsx`, `habits.http.test.ts` |
| Account change never shows the previous user's habit | `HabitDetails.test.tsx` |
| Real data with two users | Manual: [LOG_STATS_CHECK.md](LOG_STATS_CHECK.md) |

### F7. Dashboard and History

| Case | Covered by |
|---|---|
| Overall count, consistency and best streak from the backend | `dashboard.http.test.ts`, `dashboard.test.ts`, `Dashboard.test.tsx` |
| Habits that need attention; encouragement when none do | `Dashboard.test.tsx` |
| Finished results, including "no badge" | `Dashboard.test.tsx`, `badges.test.ts` |
| History lists finished habits by month, filters, sorts and pages | `history.http.test.ts`, `history.test.ts`, `History.test.tsx` |
| Uses the profile timezone for today | `dashboard.http.test.ts`, `habits.http.test.ts` |

### F8. Badges

| Case | Covered by |
|---|---|
| Ending level (Bronze to Platinum) from consistency | `badges.test.ts` |
| Every badge in the catalog has a rule | `engine.test.ts` |
| Challenge, comeback, replay and secret badges earn at the right moment | `challenges.test.ts`, `comebacks.test.ts`, `replay.test.ts`, `secret.test.ts`, `timeline.test.ts` |
| The book hides unearned secrets; stored badges stay earned | `badges.http.test.ts` |
| New badges are reported once, then marked seen | `badges.http.test.ts`, `BadgeNotifier.test.tsx` |
| The Badges page: groups, details dialog, hide locked | `Badges.test.tsx`, `BadgeSlot.test.tsx`, `groups.test.ts` |
| Habit finishes (personal and shared) on the Badges page | `HabitFinishes.test.tsx` |

### F9. Shared habits

| Case | Covered by |
|---|---|
| Create a shared habit with a start date and member cap | `sharedHabits.http.test.ts`, `CreateHabit.test.tsx` |
| Invite code: preview, join, case-insensitive, full, rate limited | `sharedHabitJoin.http.test.ts`, `JoinHabit.test.tsx` |
| Each member logs only for themselves; locked periods | `sharedHabitLogs.http.test.ts`, `SharedHabitLogging.test.tsx` |
| Group stats, member summaries without exact logs | `sharedHabits.http.test.ts`, `sharedHabits.test.ts`, `SharedHabitDetails.test.tsx` |
| Owner edits before start, new code, close joining, delete | `sharedHabitManagement.http.test.ts`, `sharedHabitManagement.test.ts`, `SharedHabitActions.test.tsx`; local database: `supabase/tests/shared_habit_management_local.py` |
| Leave, remove a member, transfer ownership | `sharedHabitMembers.http.test.ts`, `SharedHabitActions.test.tsx` |
| Shared habits on the Garden | `GardenShared.test.tsx` |
| Two joins at once never pass the cap | Manual: [SHARED_MEMBERSHIP_CONCURRENCY.md](SHARED_MEMBERSHIP_CONCURRENCY.md) |
| Join with a second real account | Manual: [LOG_STATS_CHECK.md](LOG_STATS_CHECK.md), [DEPLOY.md](DEPLOY.md) |

---

## 4. Cross-cutting checks

| Case | Covered by |
|---|---|
| CORS allows only the configured origin | `app.test.ts`; manual: [DEPLOY.md, section 4](DEPLOY.md#4-checking-it) |
| Errors never leak database details or the auth header; invite URLs are redacted in request logs | `app.test.ts`, `logPrivacy.test.ts`, `logPrivacy.http.test.ts`, each `*.http.test.ts` |
| API client sends the token, parses the error envelope and network failures | `api.test.ts` |
| Habit and invite URLs use the query string and escape ids | `paths.test.ts` |
| Dialogs, toasts and slow-request feedback | `Modal.test.tsx`, `Toast.test.tsx`, `RequestFeedback.test.tsx` |
| The login shelf wall | `ShelfWall.test.tsx`, `ShelfWall.viewport.test.tsx`, `wall.test.ts`, `loginLayout.test.ts` |
| Env values are validated at startup | `env.test.ts` |
| Row-level security is on for every table | Manual: `supabase/checks/migrations_applied.sql` (#352) |
| Phone layout, touch targets, sticky navigation | `frontend/src/test/*.test.ts` (`phoneBreakpoint`, `phoneSpacingTokens`, `phoneViewportStyles`, `phoneJoinDashboardBadges`, `touchTargets`, `mobileOverlays`, `habitDetailsLayout`, `loginLayout`, `stickyNavigation`), `NavBar.styles.test.tsx`; manual: #346 |
| The viewport test helper itself | `viewport.test.ts`; see [FRONTEND_VIEWPORT_TESTS.md](FRONTEND_VIEWPORT_TESTS.md) |
| Line weights come from tokens | `lineWeights.test.ts` |
| Contrast of text, button, health, progress and focus colours | `contrast.test.ts` |
| Keyboard use and a full contrast audit | Manual: #347 ([GARDEN_CHECK.md](GARDEN_CHECK.md)) |
| Deployed app end to end | Manual: [DEPLOY.md, section 7](DEPLOY.md#7-end-to-end-check) (#353) |
| A fresh clone runs from the README | Manual: README (#354) |

---

## 5. Gaps

Every feature has automated tests. These parts are only checked by hand, because they need real services:

- **Google sign-in** and the `profiles` trigger.
- **Row-level security and the database functions.** The fake Supabase client cannot enforce policies, so #352 checks them on the live project.
- **The static export on GitHub Pages** (`/habit?id=`, `/shared-habit?id=`, `/join` after a refresh) and Render's cold start. Covered by #353.
- **Keyboard and contrast** (#347) and **widths and themes** (#346), which have their own issues. `contrast.test.ts` only guards the colour tokens.
