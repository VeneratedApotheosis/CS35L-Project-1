# Habit Garden: Screens

What each screen shows and does. For the rules behind the numbers, see [the backend design](../backend/design.md#8-calculation-rules). For how the screens look, see [the frontend design](design.md). For the big picture, see [design.md](../design.md).

Screens 1 to 7 are for personal habits. Shared habits are implemented and described in [section 8](#8-shared-habits).

---

## Contents

- [Screens](#screens)
  - [1. Login](#1-login)
  - [2. Garden (home)](#2-garden-home)
  - [3. Overall Dashboard](#3-overall-dashboard)
  - [4. Habit Details](#4-habit-details)
  - [5. Create Habit](#5-create-habit)
  - [6. Badges and Habit History](#6-badges-and-habit-history)
  - [7. Settings](#7-settings)
  - [8. Shared habits](#8-shared-habits)

---
## Screens

```mermaid
flowchart LR
    Login --> Garden
    Garden <--> Dashboard[Overall Dashboard]
    Garden <--> Badges[Badges & History]
    Garden <--> Settings
    Garden --> Create[Create Habit]
    Garden --> Details[Habit Details]
    Garden --> Shared[Shared Habit]
    Join[Join a habit] --> Shared
    Dashboard --> Details
    Create --> Details
    Badges --> BadgeDetails[Badge Details]
```

Every main screen links to the others through the navigation bar. Each route has its own page title ("Dashboard | Habit Garden"; see [Page titles and icons](design.md#7-layout)).

**Phone navigation and headers (#383).** Below 52rem, the bottom navigation keeps five destinations: Garden, Dashboard, Badges, Settings and Add Habit. The compact labels retain full accessible names; the current destination is indicated visually and with `aria-current`. Profile information, sign-out and account actions remain in Settings. Screens own their page titles and contextual actions; the shell supplies the same safe-area-aware horizontal inset and top spacing. Garden, Dashboard, Badges, History, Settings, Create and habit details use the shared `page-header` class. Habit details and Create retain their Garden back links above their titles and their existing actions. The desktop top bar is unchanged. The navigation's active-state, safe-area and landscape checks, plus dialogs and toasts, were handled by #379; on-screen keyboard behavior still needs physical-device verification. Individual screen redesigns remain separate follow-ups.

**Phone decision status (#371):** The phone decisions below reflect the user's choices and existing screen behavior. Team agreement is still required before treating the decisions as approved for the implementation issues. Items described as current behavior are already implemented; proposed changes remain follow-up work.

### 1 Login

- The words take the left third: app name and logo, a title, a short description, and **Sign in with Google**.
- The right two thirds show eight terracotta pots on light wood shelves, on a sage wall. See [login-wall.md](login-wall.md).
- The screen follows the app's light or dark theme. The pots keep their size and fewer of them show as the screen narrows. Below 52rem (the phone breakpoint) the wall is one shelf above the words.
- A profile is created automatically on first sign-in.
- After login, users land on the Garden (empty for new users).
- Every other page requires a session. Sessions persist across refreshes until logout or expiry.

### 2 Garden (home)

Every habit is a potted plant on a wall of shelves standing on the page itself, in the order the habits were made. Each part of the Garden (My habits, Shared habits, Completed garden, in that order) is a section: the title at the left with a count, in a softer colour than the page title, then the content. There are no cards around the sections. The pots and shelves are the login wall's, 1.1 times as big on desktop, with the pots a little lower on the board. The open card may overlap neighbouring plants, because only one is open at a time. On narrow screens, each single-column shelf and its plant scale together to fit the available width, keeping the pot centered and the whole shelf visible. At most four pots stand on a shelf (fewer when the screen is narrower), and more habits just add shelves. The shelves use the same page width and margins as every page ([Page width and margin](design.md#7-layout)), and each board runs further at both ends so two thirds of the space left beside it is used. The last active slot is an empty pot that opens Create Habit. Finished habits are on their own shelves in the **Completed garden** section, the last one, and cannot be logged by holding. Each has the medal icon (`components/MedalIcon.tsx`) on the top right corner of its pot in its level's colour (Gold, Silver or Bronze), with its ribbon hanging over the pot, or an empty dashed medal when it ended with no badge (#252). The button names the level ("Walk, finished, Gold"), and the card shows the level pill before "Finished". The shelf drawing is shared with the login wall (`components/shelf/`), and the Garden's code is in `views/garden/`.

- **At rest:** the plant, at its real stage and health, with a name tag under it (#457). The tag is flat, takes the shelf's wood colour (a darker red with light text on the shared shelves), is as wide as the name (60px to 180px, a longer name ends in an ellipsis) and is only a label: the name is in the plant button's label for screen readers. **Settings > Appearance** turns the tags on or off; the choice is kept in this browser (`localStorage` key `garden-name-tags`, on by default).
- **Hover or keyboard focus:** a soft, solid card opens behind the plant, covering the plants beside it, which stands in front of it, with a faint ring round the plant. The card has the name, what is left ("5 days left this week", "Starts Nov 20" before the start, or "Finished"), a streak pill ("1 week streak", when there is a streak) and the period's progress ("Weekly progress", "4/5" and the progress pills). It takes no clicks. A touch has no hover. A mouse that has not moved since the page loaded does not count as hovering, so a cursor resting over a plant after a refresh opens no card while the page settles; the card opens on the first real movement (`views/garden/pointerMoved.ts`).
- **Hold** (0.4 seconds, with a ring that fills over the faint ring shown on hover): logs today, with the Undo toast. Scrolling cancels a hold; reduced-motion settings replace the filling animation with a steady ring. Nothing happens for a finished habit.
- **Click or tap:** the same card animates its width and position (about 0.1 seconds) to grow sideways and hold a column: at the top the facts the card does not show (three short blocks, a label over a bigger value: **Progress** such as "Week 2 of 8", **Consistency** and **Started**), at the bottom the buttons **Log today**, **Choose date** (a date dialog limited to the current period, up to today), **View details**, **Delete habit** (with its confirmation) and **Close** (side by side, centred), on the side toward the nearer edge of the screen (so it covers the plants beside it as little as it can). The plant and its part of the card stay where they were, and the new column fades in. There is one card to read, not two. A press that lasts longer than 0.25 seconds is a hold and never opens the card. It is not a modal: a press anywhere outside it, Escape, or the mouse coming onto another plant closes it, and a second click on the same plant closes it too. Focus moves to its first button. The plant stays clickable and holdable while the card is open.
- **Touch:** a hint above the shelves explains that tapping opens a plant and holding it logs today. A tap opens the card as a scrollable sheet at the bottom of the screen (there is no hover card on touch), above the bottom navigation and limited to the available viewport height, with the same content and buttons. The Undo toast appears above the sheet when present. One pot per shelf is kept at phone widths, including the add pot and completed section.
- **Corners** follow Apple's concentric rule: a corner inside a card has the card's radius minus the space between them, and the card's corners are the continuous "squircle" curve where the browser supports it.
- **Undo** toast after logging. Logging is off for finished habits. There is no edit action, because habits cannot be edited.
- **Empty state:** with no habits at all (personal or shared), a card says "No habits yet" with a **Create your first habit** link. While the lists load, a status line and placeholder cards show.
- **Nav:** Overall Dashboard, Badges, Settings, Add Habit.

### 3 Overall Dashboard

The Dashboard is the garden's to-do list and report: what is due this period, what needs care, and how things went. The page and its sections have headings only, with no captions under them. Everything comes from one call, `GET /dashboard` ([6.5](../backend/design.md#65-dashboard)). It refreshes every 60 seconds. The numbers are calculated by the backend, and the page only formats them. Its accent is the pot palette: sage, sky and terracotta. The sections are built in `views/dashboard/`, and the style guide shows the whole page with demo data.

**Hero.** Two short cards side by side on a laptop, one under the other on a phone. Every graphic has its numbers in text beside it.

| Card | Shows | Rule |
| --- | --- | --- |
| Goals met this period | A ring of the started habits that have met this period's goal ("4/7"), and under it "N of M logs done": the logs toward those goals, where logs past a target do not count twice. To its right, filling the rest of the card, a list that scrolls (and takes keyboard focus) with a small card for each started habit, least done first and met ones last: the name (a link), a pill for each log in the goal, filled for the logs done (a single bar for a goal over 7), and "1/3" with a check once met. On a phone the box goes under the ring and shows in full instead of scrolling | |
| Garden health | One bar split by how many started plants are healthy, slightly wilted and wilted, then one line per state with its count | [8.8](../backend/design.md#88-plant-health) |

**Last 4 weeks.** On the left, a header and a row of numbers as one centred block; on the right, a small calendar.

- **Header:** "Last 4 weeks" and the total ("55 logs on 24 of 27 days"), with a thin line under it.
- **Numbers:** three equal columns with a thin line between them, each a small capital label over a large number: **Active habits** (including habits that have not started yet), **Best current streak** (in periods, with the habit's name as a link under it, or "—"; [8.6](../backend/design.md#86-streaks)) and **Overall consistency** (or "—" until a habit has finished a period; [8.5](../backend/design.md#85-overall-consistency)). Each column is centred. On a phone they become rows, the label on the left and the number on the right.
- **Calendar:** the logs on every habit from the Monday three weeks before this week's to today (`daily` from the backend), as rows of Monday to Sunday. Each day is a square, darker with more logs (none, 1, 2, 3, 4 or more), with a Less to More key. Today has an outline, and this week's later days are empty dashed squares. Hovering a day shows its date and logs, and each day's date and count are in the table for screen readers. On a phone the days are buttons (1.5rem): tapping one writes its date and count in a line under the chart, and tapping it again clears the line (#375). An older backend without `daily` gets the card without the calendar.

**Rows.** Every section below the summary lists its habits as compact tiles, three to a row on a laptop and one to a row on a phone, with the name on one line.

**This period.** The started habits whose goal for the current period is not met yet, the period that ends soonest first, then the least done. Each row has the name (a link to Habit Details), **Log** (its accessible name is "Log today: <name>"), and a progress bar ("1/3") with the time left in the Garden's words ("2 days left", "Ends today"). Logging works as on the Garden: one write at a time, a toast with **Undo**, and the Dashboard refreshes, so a row leaves once its goal is met. With every goal met it says "Every goal this period is met. Nice work." The section is left out when no habit has started.

**A little attention.** The habits whose plant is not healthy, wilted first. Each row shows the habit's own plant, small, at its stage and wilt (the same type and seed as on the Garden), then the name as a link and a neutral label ("Wilted", "Slightly wilted"). A habit whose last period was missed is always here, because a miss makes the plant at least slightly wilted ([8.8](../backend/design.md#88-plant-health)). With none, a message says nothing needs extra attention.

**Current streaks.** The 6 active habits with the longest streaks. A row has the name (a link), "Not started yet" before the start date, and the streak in periods ("3 periods", since the period can be days, weeks or months). The best streak's row has a highlight and a "Best streak" label with a leaf. With more than 6 habits, "See all N in your Garden" links to the Garden.

**Recently finished.** The 3 habits that ended most recently. Each tile has the habit's plant at its final stage with the level's medal on the pot, as on the Garden (`MedalIcon`, dashed for no badge), then the name (a link), the end date, and the final progress and consistency. The badge (Gold, Silver or Bronze badge, or "No badge") is said to screen readers only. A habit under 60% of its target has no badge: a dashed, muted tile with a short encouraging note. "See all in History" links to History. With none, a message says final results will appear here.

**Unresolved product follow-up:** The current Dashboard labels and backend per-habit result levels conflict with the clarified direction that finishing an individual habit does not award it a badge, and that badges are separate achievements. The history plan distinguishes result levels from achievement badges, while other documentation calls the result a badge. Also, the current Completed garden shows each expired plant at its calculated final growth stage, which is not necessarily fully grown. Reconcile these differences separately; #371 does not change the terminology, result rules or Completed garden behavior.

**Phone decisions (#371; implementation follow-up #375):** Keep the redesigned Goals met, Garden health and Last 4 weeks sections, including the three labeled figures and activity calendar. Below them keep This period, attention, streaks and recently finished information in compact, readable rows or tiles with accessible logging and links. Reduce excess spacing and scrolling without hiding important information. The per-habit result terminology and its relationship to achievements remain unresolved as noted above; this phone-layout decision does not change them.

**States.**

- **New user:** with no active habits, "Current streaks" is replaced by a card with a **Create a habit** link. If there are finished habits it reads "No active habits".
- **Loading:** "Loading your dashboard…" with grey placeholder cards.
- **Error:** "Couldn't load your dashboard" with **Try again**. A 401 shows "Sign in to see your dashboard" with **Sign in again**.
- **After creating a personal habit or logging,** the Dashboard summary is refreshed (#170).

Shared habits are not on the Dashboard; they are on the Garden and their own page.

### 4 Habit Details

A header and five soft cards, in a grid that fits one laptop screen (one column on a phone). The page uses the shared page margins and less padding above and below ([Page width and margin](design.md#7-layout)). On a phone the cards stack (plant, this week, activity, overall, activity log), the calendar's squares and gaps get smaller, and the page keeps clear of the notch above and the bottom bar below. The three figures in a card stack only when the card itself is narrow. Everything comes from `GET /habits/:id`.

**Header:** a "← Garden" pill, the habit's name as the title, its description if it has one (two lines at most) and **Delete**.

**Phone decisions (#371; implementation follow-up #372):** Keep the header, plant, current-period progress and logging actions, calendar, overall figures and activity log. Stack the cards in the order above; keep all seven calendar columns visible. Keep the activity log's latest four dates visible and the remaining dates behind **Show all**. Show a long description as two lines with **Show more** to reveal the full text. Keep **Delete** visible in the top-right corner of the header instead of giving it a separate full-width line; retain its confirmation. No other content is removed. These header refinements are user-approved and not yet implemented; team agreement remains pending.

**Plant card:** the plant alone at its real stage ([8.7](../backend/design.md#87-plant-growth)) and health ([8.8](../backend/design.md#88-plant-health)), with a pill under it: plant type, level and the health word.

**"This week" card** (named for the period: Today, This week, This month, or "This period" for a goal every few days, weeks or months). Everything about how the habit is going:

| Shows | Rule |
| --- | --- |
| Progress bar with the count (e.g., 2/3) and how far the goal is | [8.2](../backend/design.md#82-current-period-progress) |
| Overall progress, as a ring | [8.3](../backend/design.md#83-overall-progress) |
| Consistency | [8.4](../backend/design.md#84-consistency) |
| Current streak | [8.6](../backend/design.md#86-streaks) |

The three figures are in one row, and stack only when the card itself is narrow. Under them are **Log today** and **Log date**.

**Activity card:** a month calendar of round day cells. A day with a log is filled green, with "×n" for more than one. Days of the current period that have logs are buttons: one opens a dialog listing that day's logs, each with **Remove**. Earlier periods are locked. The arrows move between months. Behind the days, a soft band joins each period (one piece in each calendar row): a light green once its goal was met, grey if it was missed, a darker green for the current period, and nearly none for periods yet to come. Days outside the habit's run (before it starts, and from its end) have no fill, only an outline. The card is as tall as the column beside it.

**Overall card** (under the calendar, on the right): three figures in one row.

- **Goal:** "3×", every week, from Nov 7.
- **Period:** "2 of 3" (just "2" for a habit with no end) and how many periods are done.
- **Days left:** the days left in the current period as the big number, with the period's dates ("Nov 14 – Nov 20") and when the whole habit ends ("Habit ends Nov 20", or "No end date") under it. Before the start it counts the days until it starts, and after the end it says "Done".

**Activity log card** (under Overall): the days that have activity, newest first, with the count for each ("Today", "Nov 8, 2026"). The latest four show, and "Show all" lists the rest. A day of the current period has a minus button that takes one activity off that day (the latest one), with the same toast as removing from the calendar. Earlier periods are locked and have no button.

**Actions:**

- **Log today.** One press logs today in the profile's time zone. Disabled once the habit has finished, while a save is running, and until today's date is known.
- **Log date.** Opens the same dialog as the Garden's "Choose date": any day from the period's start (or today, before the start) up to today.
- **Undo** toast for about 5 seconds after logging, as in the Garden. Saving refetches the habit, so the whole page shows the saved state. Nothing in the cards changes size while a save runs.
- **Remove a log** from the current period, from the calendar's dialog or with the minus button in the activity log. Earlier periods have no remove action.
- **No editing.** A habit cannot be changed after it is created, so the name, description, plant, goal and duration are all fixed. To change one, delete it and create a new one.
- **Delete habit** (with confirmation). The outlined **Delete** button in the header opens a dialog that names the habit and says it can't be undone. Confirming calls `DELETE /habits/:id`, removes the habit and its logs, and goes back to the Garden. If the habit is already gone it counts as deleted. If deleting fails, the dialog stays open with an error. The code is `components/DeleteHabit.tsx`.

### 5 Create Habit

The page uses the wide shell and the soft cards from Habit Details (#356). On laptops, numbered setup cards (name, rhythm, company) sit beside a sticky plant picker and live goal preview. On phones, the compact plant picker comes first, followed by the setup cards in one column; controls wrap and retain touch-sized targets. Review and invitation confirmation remain narrow cards. Both themes use shared surface, text and focus tokens.

| Field | Details |
| --- | --- |
| Name | Required, 1–100 characters |
| Description | Optional, up to 500 characters |
| Goal | Target count per period (1–50) + recurring period: interval (1–365) and unit (days, weeks, or months). E.g., 3 times every 1 week. |
| Duration | Number of periods (1–52, required). The calculated end date is shown. |
| Start date | Today or later. Personal habits default to today and omit it from the request, so the backend uses the profile timezone. Shared habits default to tomorrow in the saved profile timezone; selecting today shows a warning because nobody else can join. A past date is rejected. |
| Plant | Choose one of the ten registered plant types, with a healthy stage-1 preview. The Garden uses the same renderer and stored type; each saved habit has its own ID-based shape and pot, so previewing another shape does not save a particular random seed. |

- **Goal preview:** a sentence summarizing the setup, e.g., "Go to the gym 3 times every week for 4 weeks."
- **Confirm step:** before saving, a summary of the goal that says it can't be edited later. To fix a mistake, delete the habit and create it again.
- **Validation errors** are shown inline. If saving fails, an error message is shown.
- **After creation:** redirect to the Garden (`/`), where the newly saved habit appears. **Cancel** returns to the Garden.

### 6 Badges and Habit History

The Badges page (`/badges`, `views/Badges.tsx`) is laid out the way osu! lays out its medals: a count, then groups of compact medal grids with no text. It reads the badge book from `GET /me/badges` (`lib/badges.ts`), with a loading line, and an error card with a retry, like the Dashboard. The backend sends no art, so `views/badges/badgeIcons.ts` maps each badge id to an icon, with a fallback for unknown ids. The style guide and tests use `views/badges/sampleBadgeBook.ts`, sample data in the same shape.

**Earning a badge.** `components/BadgeNotifier.tsx` sits in the signed-in layout. Logging, creating a habit and saving the display name push the `new_badges` from their response to it, and on load it asks `GET /me/badges/unseen` for badges earned while the app was closed. Badges show one at a time. Bronze and Silver get a toast with "View badges", raised above any Undo toast. Gold, Platinum and secret badges get a dialog with the large medal. Each one is marked seen (`POST /me/badges/seen`) when it is shown. The achievement ideas are in [badges-ideas.md](../badges-ideas.md) and the medals are in the style guide (`/style-guide`, "Badge medals" and "Badges page").

- **Summary card:** "20 of 73 earned" and the earned count for each tier (Bronze, Silver, Gold, Platinum). The total counts only badges the user can see, so it grows when a secret badge is found.
- **Hide locked:** a toggle that drops the locked badges. Earned and in-progress badges always show.
- **Groups:** Getting started, Logging milestones, Finishing habits, Streaks, Garden and plants, Comebacks, Hard challenges, Badge collector, and Secret badges. Each has a rule above it, a small heading with its earned count ("5/8"), and a compact grid.
- **Slots:** only the badge, with no text. Earned badges are solid medals, in-progress badges are a ring that fills with the tier color, and locked badges are muted with a lock. Hover or keyboard focus shows a small card with the name, tier, rule and status. Click or tap opens a dialog with the large medal, the rule, the date or progress, and **Previous badge** and **Next badge** buttons. Touch screens have no hover card, so a tap opens the dialog.
- **Secret badges:** never shown as locked or in progress, and never counted ahead of time. The Secret group only exists once one is earned, and has pink starburst medals. Earned badges are permanent.
- **Badges | History switch:** two links under the title, styled as a segmented control, with `aria-current` on the current one. The Badges nav item stays current on `/history`.
- **Habit finishes (#342):** beneath the achievement grid, a separate section reads the first page (20 results) of `GET /me/history`, using its account-scoped cache. It mixes personal and shared finishing levels with final progress, consistency and the final plant. Shared rows have a visible Shared marker, use the group plant, and open shared details. A link opens the full History list; empty, loading, fetch error/retry and sign-in recovery are independent of the achievement grid. Finishing levels remain separate from achievement medals.
- **Habit history (`/history`, `views/History.tsx`, #254):** every finished habit, including those without a badge, from `GET /me/history`. A summary card (how many finished, the count per level, activities logged and the average final progress), level filter buttons with counts and a sort (newest, oldest, best result). Newest and oldest group the rows under month headings; best is one list. Each row has the plant as it ended, the name, the level pill (dashed for no badge), the goal and dates, and the final progress, periods met, activities and best streak; the whole row opens personal or shared details according to its `shared` flag. 20 load at a time with **Show more**. The filter and sort are in the URL. Empty, loading, error and no-match states are covered by tests. The plan is [habit-history-plan.md](habit-history-plan.md).
- **Empty state:** every achievement is listed as locked.
- **Nav:** Overall Dashboard, My Garden, Settings.

**Badges on phones (#371; implementation follow-up #381):** Arrange three badges per row, with comfortably tappable badge targets and no horizontal overflow. Keep achievement groups expanded by default and allow each group to be collapsed and reopened. The current groups are always expanded; the user-approved collapse control is not yet implemented, and team agreement remains pending.

### 7 Settings

The current `/settings` page implements the timezone field (saved through
`PATCH /me`) and an Account section with profile details (#259), Sign out and Delete account. Signed-in pages initialize
an empty profile timezone from the browser (UTC if detection is unavailable)
before allowing habit actions. An existing saved timezone is never replaced
automatically. Profile setup failures offer **Try again** and **Sign in again** (#187). An explicit retry keeps the recovery screen visible with a disabled **Trying again…** button. **Sign in again** calls `signOut()` so the user can start a fresh session. A 401 still shows **Sign in to continue** with only **Sign in again**.

- **Profile (#259):** shows the email and Google profile photo, with a default picture if none is available or loading fails. The display name is editable through `PATCH /me` with only `display_name` in the body. Surrounding spaces are trimmed; empty names and names longer than 50 characters are rejected without a request. Failed saves keep the draft, and success updates the cached profile and invalidates the caller's shared habit/invite summaries. Name and timezone saves share a per-account queue so their full-profile responses cannot overwrite each other's edits.
- **Timezone:** defaults to the browser's on first sign-in, and can be changed here. A successful save shows a "Timezone saved." toast.
- **Appearance:** choose Light or Dark. The choice applies immediately and is saved in this browser; without a saved choice, the app starts with the system preference. The same section has **Show name tags** and **Hide name tags** for the tags under the Garden's plants (#457), also saved in this browser. The accessible controls are in a separate Appearance section.
- **Sign out**, under Account, with the signed-in email above it. It is no longer at the bottom of the Garden. **Delete account**, under Account: the button opens a dialog that lists what is deleted (habits, activity logs, badges) and asks the user to type `DELETE`. The backend transfers any owned shared habits to their earliest remaining member (or deletes a group with nobody else), then removes the user's personal data and shared logs/memberships. It calls `DELETE /me`, signs the user out and the signed-in layout sends them to the login page. If deleting fails, an error shows and the user stays signed in. The code is in `views/settings/AccountSection.tsx`.
- **Nav:** Overall Dashboard, My Garden, Badges.

**Phone decisions (#371; implementation follow-up #376):** Preserve the existing Timezone → Appearance → Account order and overall layout. Keep controls readable and easy to tap, with compact spacing; make only minor spacing or responsiveness improvements if needed. Keep **Delete account** visible in Account with its existing typed confirmation. Do not add collapsible sections or menus solely for the phone layout.

### 8 Shared habits

Creation and invite copying (#274), joining (#275), shared habit details (#276), logging (#277), Garden cards (#279), and owner/member actions (#278) are implemented. Editing shared-habit fields is available through the API but has no app form. The rules are in [the backend design](../backend/design.md#66-shared-habits) and the tables are in [the database design](../database/design.md#8-shared-habits).

**Create (#274).** Create Habit (screen 5) has a choice between "Just me" and "With friends". With friends adds **Join by**, between today and the start date (default: the day before the start, or today when starting today), and **Max members**, from 2 to 50 including the owner. Shared creation uses the saved profile timezone and defaults to the next local date. It explains that joining closes after the deadline or as soon as any member reaches the start date in their saved membership timezone. Selecting today displays a warning in the form and confirmation. The confirm step says the goal and start date lock once a friend joins, and that after the start nothing can be edited. After saving, the owner sees a copyable invite link only after the server confirms it is available and has room; unavailable links are hidden and failed checks can be retried. Availability is rechecked periodically while the screen is open. Personal creation redirects to the Garden, and the invite step ends with **Go to garden**.

**Invite.** Invite links use `/join?code=...`, with the deployment base path included, to support the static GitHub Pages export (the same approach as personal habit details). The shared habit page shows the link with a copy button; owners also have **Get a new link** and **Close joining** in Manage shared habit. Joining also closes after the join by date or when any member reaches the start date in their saved timezone (#272).

**Join (`/join?code=...`, #275).** Signing in is required before fetching the preview, and Google sign-in returns here with the invite code. The page shows the name, the goal as a sentence, the start date, the owner's name and how many places are left. It says that other members will see your display name. A wrong, closed or expired link shows one message that does not say which. A full habit and an ended joining window each have their own message, including when the state changes between preview and Join. Network failures offer a retry, and expired sessions offer sign-in again. Successful joining shows a confirmation and a **View shared habit** link (#276); creation has the same link. Rejoining uses the backend's idempotent operation, which does not add duplicate membership. The preview does not currently expose an already-member flag or habit ID, so it cannot automatically skip this page for existing members.

**Join on phones (#371; implementation follow-up #374):** Keep the invite details and display-name privacy notice visible, arranged compactly, followed by a natural-width **Join** button with an accessible touch target. Keep **Back to Garden** below the invite card. Preserve the existing loading, sign-in, error, retry and success states. Do not collapse or remove important invite information.

Across phone screens, favor compact buttons with accessible touch targets rather than full-width buttons by default. Reduce excessive padding, gaps, whitespace and card height while preserving readable text and a clear hierarchy. Organize important information efficiently instead of hiding it just to save space.

**Shared habit page (`/shared-habit?id=...`, #276, redesigned in #337).** Uses `GET /shared-habits/:id`, with account-specific query keys and a 60-second refresh. Unavailable or inaccessible habits show a generic error, network failures can be retried, and a background network failure keeps the last loaded values visible. A refreshed 401/404 hides cached details. Group dates and state come from the backend.

The page has the same header and cards as Habit Details (screen 4), reusing the components in `views/habit/`. The member's own stats (`own_stats`, in the membership timezone given by `own_today`) stand where a personal habit's stats do, so the calendar, log and figures show the member's own days. The group's `stats` are used only where the text below says so. The layout and corners follow screen 4, except for the shared-specific phone decisions and open questions below.

- **Header:** the "← Garden" pill, the name and the description. There is no Delete button in the header; owners can delete in Manage shared habit, while regular members cannot.
- **Plant card:** the one shared plant, at the group's growth stage and health.
- **"This week" card:** the group's average activities per member as the main bar and count, which can be fractional (shown to two decimals at most, never rounded in the API). Under it a smaller bar shows the member's own count. The three-figure row is the member's own overall progress ring, consistency and streak. **Log today** and **Log date** log the member's own activity, as in screen 4. Logging is disabled before the start date (shared habits cannot be logged before they start, unlike personal ones), once the member's habit has finished, and while a save runs.
- **Activity card and activity log (#277):** the member's own days, with the same bands, outlines, day dialog and minus buttons as screen 4. Locked periods and other members have no remove controls. Bounds and expiry use `own_today` and `own_stats`, not the group date or the profile date.
- **Overall card:** the goal, the period and the days left, from the member's own dates, with **Members** under them: how many members out of the maximum.
- **Logging (#277):** the Undo toast is the one in screen 4. An add or remove response immediately updates the group stats and plant, the member's stats and days, and the member's row; the full detail is then refetched. A failed refetch cannot turn a saved log into an apparent failed save.
- **Past periods (#343):** a caller-only list below the cards shows completed periods newest first, with inclusive dates, activity count/target (including over-target counts) and Target met/Target not met. The first four show, with Show all/Show fewer for longer histories. Before any period ends it explains when history will appear. It uses only `own_stats.periods`; group summaries and other members' exact logs are not substituted. Current/upcoming periods have no row and earlier periods have no editing controls.
- **Members card** (below the grid, with Invite): a row for every member with name, overall progress, current period count, streak and health. It is a table on a wide screen and a list on a phone. Exact logs are never shown. Before the start it is titled "Who has joined".
- **Invite card:** the join deadline, the invite link and **Copy invite link**, with a manual-copy fallback, or "Joining is closed" once the link is closed. Every current member can copy the link. Replacing it updates this card; closing joining removes the link.
- **Manage shared habit (#278):** owners choose another member and then **Remove member** or **Transfer ownership**. They also have **Get a new link**, **Close joining** (while a code exists), and **Delete shared habit**. Regular members see only **Leave habit**. Every action opens a named confirmation before sending a request. Leaving/removal keeps past logs but excludes the departed member from group averages; deletion removes the habit and all members' activity. Transfer keeps the old owner as a regular member, with Leave now available; a sole owner must invite someone before transferring, or delete the habit instead. Editing the habit's fields has no app form.
- **Management limits and feedback:** invite changes are disabled once the caller or group has started. The server also checks other members' private membership timezones and any permanent start lock; a 400 explains that the invite can no longer change. Replacing a link invalidates the old one; closing can be reversed with a new link only while the backend allows invite management. Pending confirmations block duplicate requests and dismissal. Failures keep the confirmation open with retry or sign-in again; stale permissions/membership trigger a refresh. Successful changes refresh the account's shared queries and invite previews; transfer and invite changes update confirmed cache values immediately, while removal refetches backend group calculations. Leave/delete discard cached detail and return to the Garden.

**Phone decisions (#371; implementation follow-up #373):** Keep the members' phone list, but initially show four members and provide **Show all** for the rest. Place Invite and shared-habit management below Members, with the existing Past periods section between Invite and management. Show long shared descriptions as two lines with **Show more**, as on personal habits. The shortened member list and expandable description are user-approved, not current behavior; today the list shows every member and descriptions are truncated. Team agreement remains pending.

**Garden (#279).** The **Shared habits** section comes after **My habits** and before **Completed garden**. It has the same pots on shelves as the personal ones, but **red**, so they read as a different shelf, and its name tags are red too. Shared plants are oldest first, with the ID as a tie-breaker. Each plant is at the group's stage and health. Hover shows the usual card with the caller's own integer period count (not the fractional group average) and a "N members" pill in place of the streak. Click opens the card with the member count (e.g. 3 of 5), the caller's progress (Week 2 of 8) and the buttons **View details** (to `/shared-habit?id=...`) and **Close** only: holding a shared plant does not log, and there is no Log today, Choose date or Delete here, because logging and management stay on Details. Future and finished habits show their status. Both lists paginate independently. A shared-list loading/error state does not hide personal shelves, and a personal-list failure does not hide shared plants. The all-empty message appears only after both lists are empty; shared-only accounts never get a false empty Garden. Queries are scoped per account, shared summaries refresh every 60 seconds, and shared creation/join/logging invalidate the shared query prefix. List responses contain the card summaries without detail requests.

**Finishing results (#342).** Each member gets their own finishing level from their own progress and consistency; the group has no level. Finished shared plants appear only in Completed garden, marked as shared and showing the group's stage and health with the caller's level marker. Completed personal shelves come first, then red shared shelves in the same Completed garden section. Active shared plants remain in Shared habits. Completion uses the group state, so an eastern member finishing first does not move a still-running group into Completed. Shared shelf actions remain View details/Close, with logging locked in Details once finished. History and Badges show the same shared marker and route to `/shared-habit?id=...`.

**Nav:** the same as the other screens.
