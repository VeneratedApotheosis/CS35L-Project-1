# Garden, dashboard and accessibility checks

The original flow checks below have been updated for the current UI. The #347 keyboard/contrast audit follows them; it does not complete the full visual-width matrix in #346.

Run the backend on port 3000 and the frontend on port 5173 using the root README.
Open http://localhost:5173 and sign in. These checks use the real database;
the automated frontend tests use mocked HTTP responses instead.

1. **Empty:** sign in with a test account that has no habits. The Garden shows
   "No habits yet" and a "Create your first habit" link to `/create`.
2. **Create and return:** create a habit such as "Read", 3 times every week for
   4 weeks. Saving a personal habit returns to the Garden (`/`). Find its plant;
   its name is on the name tag under the pot. Move the mouse over the plant (the
   hover card waits for a real mouse movement, so a cursor resting there after a
   refresh opens nothing) or keyboard-focus it for the name, what is left and
   the progress, refresh, and confirm it remains. Dashboard shows the personal
   counts and statistics; shared habits have their own Garden section and
   Details page.
3. **Future start:** create a habit starting tomorrow in the saved profile
   timezone. Its card shows its start date. First sign-in initializes the profile
   timezone from the browser, falling back to UTC when detection is unavailable.
4. **Account isolation:** sign out, then sign in with another test account.
   The first account's habits must not appear. Sign back in to the first account
   and confirm its habits return.
5. **Loading:** open browser developer tools, select Network, and enable slow
   network throttling. Reload the Garden. "Loading your habits…" and placeholder
   cards appear before the saved list or empty state. Restore normal speed.
6. **Error and recovery:** stop the backend with Control+C in its terminal and
   reload the Garden. It shows "Couldn't load your habits" with "Try again".
   Restart the backend, then click "Try again"; the saved list returns.
7. **Pagination:** if an account has more than 50 habits, use "Load more habits"
   to see additional saved habits. A failed next-page request keeps already loaded habits
   visible alongside the error message.
8. **Layout:** check a narrow window, keyboard navigation, and light/dark themes.
   Long names are cut with an ellipsis on their tag; the current Garden displays
   plants on shelves. In Settings > Appearance choose "Hide name tags": the tags
   leave the Garden and stay off after a refresh (the choice is kept in this
   browser as `garden-name-tags`). "Show name tags" brings them back.
9. **Habit details:** click a plant: its hover card grows sideways into the open
   card with Log today, Choose date, View details, Delete habit and Close, and
   it shrinks closed again on Close, Escape or a press outside it (the open and
   close transitions were restored in PR #458). Choose View details. The personal
   URL is `/habit?id=<id>` and shared URLs use `/shared-habit?id=<id>`. Details
   show the name, plant, progress, calendar and activity log. Hard refresh works.
10. **Inaccessible detail:** copy a test account's habit URL, then sign in with
    a different test account and open that URL. It shows "Habit not found"
    without the original name or any other habit details. A nonexistent UUID
    produces the same message. Signed-out visitors are redirected to login.
11. **Creation failure:** stop the backend before confirming a new habit.
    Saving shows an error and leaves the form filled in; it must not redirect
    away. Restart the backend and use Retry; entered values remain.

Automated checks from `frontend/`:

```sh
npm test
npm run lint
npm run typecheck
npm run build
```

The Garden tests (`views/Garden.test.tsx`, `GardenShared.test.tsx`) cover
loading, emptiness, fetch failure and recovery, next-page success/failure,
profile timezone boundaries, account changes, authorization headers, cache
refresh after creating a habit through the form, and the name tags turned off
in Settings. `views/garden/GardenShelves.test.tsx` covers the shelves, the hover
card (shown only after a real mouse movement, `@/test/mouse`), hold to log,
touch, the open card and its Escape and outside-press closing, and logging
another day.


## Keyboard and contrast audit — #347 (November 29, 2026)

The isolated browser audit ran the local app with representative mock accounts
and API responses, in Chrome 158. It did not read or write real Supabase records.
Login used a signed-out mock; the other pages used an isolated signed-in mock.
Axe-core checked WCAG 2 A/AA and 2.1 AA tags, followed by actual keyboard events.
Next.js development tools were excluded from the product audit.

All ten screens below passed at **1280 × 900** and **390 × 900**, in **light and
dark** themes (40 screen states). The details are in
[ACCESSIBILITY_347_RESULTS.json](ACCESSIBILITY_347_RESULTS.json).

| Screen | Controls and focus | Axe scan | Keyboard dialogs/extra checks |
| --- | --- | --- | --- |
| Login | OK | 0 violations | Sign-in has an accessible name; OAuth itself was not executed |
| Garden | OK | 0 violations | Enter opens a plant; Escape closes and restores focus |
| Create habit | OK | 0 violations | Arrow keys select With friends; Join by and member cap become reachable; native date subfields were included |
| Habit details | OK | 0 violations | Log date and Delete confirmations trap Tab/Shift+Tab, close on Escape and restore focus |
| Shared habit | OK | 0 violations | Owner Delete confirmation has the same focus behavior |
| Join | OK | 0 violations | Preview and Join control named and reachable; no live join performed |
| Dashboard | OK | 0 violations | Action/link names and progress/health summaries exposed |
| Badges | OK | 0 violations | Badge details trap focus, close with Escape and restore it; Habit finishes links reachable |
| History | OK | 0 violations | Filter, sort and personal/shared result links reachable |
| Settings | OK | 0 violations | Inputs/actions reachable; Delete account confirmation traps focus, closes on Escape and restores it |

### Findings fixed under #347

- Light muted labels and calendar dates failed text contrast (3.58–3.97:1).
  Muted text now uses the stronger theme text color.
- Light links failed on some card/page surfaces (3.96–4.33:1). The semantic
  link color is darker; the light focus indicator also uses the deeper teal.
- Dark primary buttons had cream text on green at 3.14:1. Their foreground is
  now dark ink, retaining the green background. Primary/danger hover foregrounds
  were checked separately with token regression tests.
- The Dashboard's dark best-streak label failed at 4.13:1; its semantic pot mark
  is now lighter. Dark muted text is readable on secondary surfaces too.
- Health bar marks now use theme-specific green/amber/coral tokens with at least
  3:1 surface contrast. Text labels and counts remain, so health is not conveyed
  by color alone. Progress bars and focus tokens have the same contrast floor.
- The log-date calendar inherited reduced weekday opacity. It now uses full
  opacity so weekday names meet normal text contrast in both themes.
- Native date-picker icon subcontrols did not retain the input focus cue. Inputs now use `:focus-within` with a full-contrast outline, including when the browser focuses a date subcontrol.
- Garden popup Escape previously left keyboard focus behind on a removed
  control. Focus now returns to the plant that opened it.

Thresholds follow W3C: [text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)
requires 4.5:1 for normal text, and [non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)
requires 3:1 for meaningful UI marks. Disabled controls and decorative plant art
are excluded from those requirements. `src/styles/contrast.test.ts` guards the
semantic text, button, health, progress and focus pairs; Garden tests cover Escape.

### Scope and follow-up

This is a keyboard/contrast check, not a claim of complete accessibility or the
full #346 layout audit. 360, 430 and 1920px still need that issue's visual review,
as do physical touch devices and assistive-technology testing. Horizontal overflow
was observed on the 390px Garden and is recorded here for #346; no unrelated
Garden layout redesign was made under #347. Live OAuth, real two-account RLS and
destructive database actions were not exercised by this mock-data audit.


## Full width/theme matrix — #346 (November 29, 2026)

The local Chrome 158 audit visited all requested screens at 360, 390, 430,
1280 and 1920 CSS pixels in light and dark themes. History was included too:
**100 screen states** at 900px viewport height. Representative accounts included
personal/shared, active/finished habits; Create was checked with With friends
fields visible. All account/API responses were isolated mocks, not live DB writes.
Full-page screenshots were captured; overflow was measured from the rendered
DOM and visually confirmed on the phone Garden. This is a browser viewport
check, not a physical-device or real-account end-to-end test.

Each cell covers **both light and dark**. The recorded state results are in
[LAYOUT_346_RESULTS.json](LAYOUT_346_RESULTS.json).

| Screen | 360px | 390px | 430px | 1280px | 1920px |
| --- | --- | --- | --- | --- | --- |
| Login | OK | OK | OK | OK | OK |
| Garden | #428 | #428 | #428 | OK | OK |
| Create habit | OK | OK | OK | OK | OK |
| Habit details | OK | OK | OK | OK | OK |
| Shared habit | OK | OK | OK | OK | OK |
| Join | OK | OK | OK | OK | OK |
| Dashboard | OK | OK | OK | OK | OK |
| Badges | OK | OK | OK | OK | OK |
| History | OK | OK | OK | OK | OK |
| Settings | OK | OK | OK | OK | OK |

**Filed bug:** [#428 — Garden shelves overflow phone viewports at 360–430px](https://github.com/VeneratedApotheosis/CS35L-Project-1/issues/428).
With an active personal plant and the Add pot, the document extends to roughly
630px. The right side of the first shelf and Add control are outside the viewport.
The same issue accounts for all six failing states; it is not six separate bugs.
The other 94 states had no document-level horizontal overflow. The axe scan had
zero reported WCAG A/AA violations across the matrix. Long scrolling on phone
Details/Badges is expected; content remains in one column and reachable.

The previously noted #347 Garden overflow is now tracked by #428. This ticket
records it; fixing that layout belongs to the separate numbered bug. The #348
lazy-dialog change subsequently received a focused phone/laptop browser smoke
check; it changes when the calendar loads, not the page layout.
