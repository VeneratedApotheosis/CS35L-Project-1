# Performance check — #348

Measured November 29, 2026. The before build already includes #343's Past periods list. Both versions were built with `NEXT_PUBLIC_BASE_PATH=/CS35L-Project-1 npm run build` and served as static exports in isolated Chrome 158 contexts. All account/API responses were mocked consistently; these measurements establish bytes and request counts, not real Render cold-start latency.

## Initial JavaScript per route

Each row sums the unique JavaScript `<script src>` assets in that route's exported HTML. Raw sizes are minified output bytes; gzip uses Python gzip level 9 per file. This excludes HTML, CSS, fonts, images, later navigation/prefetch and the deferred calendar chunk. CDN compression/caching may differ. Full measurements are in [PERFORMANCE_348_RESULTS.json](PERFORMANCE_348_RESULTS.json).

| Route | Raw JS before → after | Gzip before → after | Gzip change |
| --- | --- | --- | --- |
| `/` | 1,102,374 → 1,036,776 B | 330,440 → 311,865 B | -18,575 B |
| `/login` | 933,433 → 933,591 B | 275,356 → 275,815 B | +459 B |
| `/create` | 1,014,493 → 1,014,693 B | 302,551 → 303,038 B | +487 B |
| `/habit` | 1,099,571 → 1,033,825 B | 328,925 → 310,159 B | -18,766 B |
| `/shared-habit` | 1,109,560 → 1,043,928 B | 331,403 → 312,774 B | -18,629 B |
| `/join` | 882,925 → 883,125 B | 260,767 → 261,249 B | +482 B |
| `/dashboard` | 1,022,041 → 1,022,241 B | 305,504 → 305,991 B | +487 B |
| `/badges` | 1,010,017 → 1,010,217 B | 301,887 → 302,374 B | +487 B |
| `/history` | 1,006,970 → 1,007,170 B | 300,990 → 301,477 B | +487 B |
| `/settings` | 934,222 → 934,422 B | 278,886 → 279,372 B | +486 B |

The Garden, personal Details and shared Details each remove roughly 18 KiB of initial gzipped JS (about 5.6%). Other routes increased by less than 0.5 KiB gzip from the shared runtime/cache-policy changes. The date picker now loads only when opened; it remains available and uses the same calendar, bounds and save behavior. This defers bytes rather than removing the feature.

## Browser API requests

| Scenario | Before | After | Reason |
| --- | --- | --- | --- |
| Cold Garden load | 5 | 4 | One profile read instead of two; habits, shared habits and unseen-badge reads remain |
| Hover a finished personal plant | 1 detail read | 0 | No hidden streak fetch for a finished card; opening details/actions can still fetch required data |
| Immediate visibility-return event while fresh | 0 | 0 | No reduction measured in this specific probe; no improvement claimed |
| Shared Details idle foreground for 65 seconds after load | 2 | 2 | One minute profile refresh and one shared-detail refresh intentionally remain |

The measurements use a new browser context for each version. The final scenario keeps one shared page visible for 65 real seconds; no simulated server delay is used. API timing offsets in the JSON are diagnostic, not benchmark claims.

## Changes and refresh reasons

- `QueryProvider` treats query data as fresh for 30 seconds, reducing remount/focus refetches of just-loaded data. Explicit mutations still invalidate affected queries immediately. Existing invite-preview queries retain their explicit zero stale time so availability checks remain current.
- `ProfileSetup` owns the single 60-second profile poll. Page/logging/settings consumers use the same cached query without installing extra interval timers. The profile refresh keeps the saved timezone/date and external profile edits current; tests verify the date updates across midnight and that explicit invalidation bypasses freshness.
- Shared Detail and shared Garden summaries still poll every 60 seconds to show other members' activity. These normal polls pause while the page is hidden. Reopening a stale page, retrying a failure, creating/joining/logging/deleting, and membership changes are valid refresh reasons.
- A finished shelf card does not need a live streak. The detail query for hover is disabled for finished personal habits; the actions panel and Details retain their own required fetches.
- The log-date dialog is dynamically imported and mounted only on demand. A lightweight status announces opening; the native dialog then takes focus and restores it on closing. Existing tests were updated to await the asynchronously opened dialog.

## Validation and PR-ready numbers

Regression coverage includes caller-only past periods before/during/after a shared habit, profile deduplication for several consumers, the single minute timer across midnight, explicit invalidation, and lazy date logging/Undo. A focused browser smoke check opens personal/shared date dialogs at phone and laptop widths in both themes, checks focus trapping and Escape, and reports axe results.

Final validation (at the time of #348; the suite has grown since): all 909 frontend tests, TypeScript, lint and the production build pass. The focused browser check passed eight screen states and 16 modal checks, with no reported axe violations or focus-trapping/Escape/restoration failures. The wider #346 matrix is recorded separately in [GARDEN_CHECK.md](GARDEN_CHECK.md).

PR summary: Garden initial API calls **5 → 4**; finished-plant hover requests **1 → 0**; Garden initial gzip JS **330,440 → 311,865 bytes**; personal Details **328,925 → 310,159 bytes**; shared Details **331,403 → 312,774 bytes**. Shared minute refreshes remain **2 → 2** for a reason. Real Render latency is outside these mock-response measurements.
