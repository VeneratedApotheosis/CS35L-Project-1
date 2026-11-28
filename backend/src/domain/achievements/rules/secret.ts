import { DateTime } from "luxon";
import {
  countTo,
  localDate,
  localTime,
  logDays,
  longestQuietSpell,
  mostActiveAtOnce,
  weekday,
  yesNo,
  type Badge,
  type BadgeFacts,
} from "../facts.js";
import type { BadgeLog } from "../types.js";

// Section 9 of docs/badges-ideas.md. Hidden until earned: the book leaves out
// unearned secrets. Times of day use when a log was saved (`created_at`) in
// the profile timezone. Dates use the day the activity happened
// (`occurred_on`). Fashionably Late needs shared habits, so it is left out
// (badges-plan.md section 9). 100% is in meta.ts, because it counts badges.

function allLogs(facts: BadgeFacts): BadgeLog[] {
  return facts.habits.flatMap((habit) => [...habit.habit.logs]);
}

// True when some log was saved between `from` and `to` local time, both
// inclusive, given as [hour, minute].
function savedBetween(
  facts: BadgeFacts,
  from: [number, number],
  to: [number, number],
): boolean {
  const start = from[0] * 60 + from[1];
  const end = to[0] * 60 + to[1];
  return allLogs(facts).some((log) => {
    const { hour, minute } = localTime(log.created_at, facts.input.timezone);
    const at = hour * 60 + minute;
    return at >= start && at <= end;
  });
}

function loggedOn(facts: BadgeFacts, test: (date: string) => boolean) {
  return yesNo(logDays(facts).some(test));
}

// The most backdated logs (the activity day is before the day it was saved)
// saved on one local day.
function mostBackdatedInADay(facts: BadgeFacts): number {
  const zone = facts.input.timezone;
  const perDay = new Map<string, number>();
  for (const log of allLogs(facts)) {
    const saved = localDate(log.created_at, zone);
    if (log.occurred_on < saved)
      perDay.set(saved, (perDay.get(saved) ?? 0) + 1);
  }
  return Math.max(0, ...perDay.values());
}

function mostLogsInADay(facts: BadgeFacts): number {
  return Math.max(0, ...[...facts.days.values()].map((day) => day.count));
}

// The habit starts 6 or more calendar months after the day it was created.
function startsMuchLater(facts: BadgeFacts): boolean {
  const zone = facts.input.timezone;
  return facts.habits.some(({ habit }) => {
    const created = DateTime.fromISO(localDate(habit.created_at, zone), {
      zone: "utc",
    });
    const sixMonths = created.plus({ months: 6 }).toISODate() as string;
    return habit.start_date >= sixMonths;
  });
}

const base = { chapter: "secret", secret: true } as const;

const totalOf = (
  id: string,
  name: string,
  target: number,
  tier: Badge["tier"],
): Badge => ({
  ...base,
  id,
  name,
  description: `Log your ${target.toLocaleString("en-US")}th activity.`,
  tier,
  evaluate: (facts) => countTo(facts.totalLogs, target),
});

export const secretBadges: Badge[] = [
  {
    // Ends where Night Owl's window starts, so one log earns only one of them
    // (docs/badges-steps-6-7-plan.md, decision 4).
    ...base,
    id: "early-bird",
    name: "Early Bird",
    description: "Log an activity between 4 and 6 AM, your local time.",
    tier: "bronze",
    evaluate: (facts) => yesNo(savedBetween(facts, [4, 0], [5, 59])),
  },
  {
    ...base,
    id: "night-owl",
    name: "Night Owl",
    description: "Log an activity between midnight and 4 AM.",
    tier: "bronze",
    evaluate: (facts) => yesNo(savedBetween(facts, [0, 0], [3, 59])),
  },
  {
    ...base,
    id: "midnight-gardener",
    name: "Midnight Gardener",
    description: "Log an activity in the first 5 minutes after midnight.",
    tier: "silver",
    evaluate: (facts) => yesNo(savedBetween(facts, [0, 0], [0, 5])),
  },
  {
    ...base,
    id: "new-year-new-me",
    name: "New Year, New Me",
    description: "Create a habit on January 1st.",
    tier: "silver",
    evaluate: (facts) =>
      yesNo(
        facts.habits.some(({ habit }) =>
          localDate(habit.created_at, facts.input.timezone).endsWith("-01-01"),
        ),
      ),
  },
  {
    ...base,
    id: "leap-of-faith",
    name: "Leap of Faith",
    description: "Log an activity on February 29th.",
    tier: "gold",
    evaluate: (facts) => loggedOn(facts, (date) => date.endsWith("-02-29")),
  },
  {
    ...base,
    id: "lucky-seven",
    name: "Lucky Seven",
    description: "Log 7 activities in one day.",
    tier: "silver",
    evaluate: (facts) => countTo(mostLogsInADay(facts), 7),
  },
  {
    ...base,
    id: "procrastinator",
    name: "Procrastinator",
    description: "Log 5 activities for earlier days, all on the same day.",
    tier: "silver",
    evaluate: (facts) => countTo(mostBackdatedInADay(facts), 5),
  },
  totalOf("nice", "Nice", 69, "bronze"),
  totalOf("blaze-it", "Blaze It", 420, "bronze"),
  {
    ...totalOf("over-9000", "Over 9000", 9001, "platinum"),
    description: "Log 9,001 activities in total.",
  },
  {
    // A weekly habit that starts on a Monday always ends on a Sunday, so a
    // Gold is needed to keep this one rare.
    ...base,
    id: "sunday-best",
    name: "Sunday Best",
    description: "Finish a habit with a Gold on a Sunday.",
    tier: "silver",
    evaluate: (facts) =>
      yesNo(
        facts.habits.some(
          (habit) =>
            habit.result.expired &&
            habit.result.badge === "gold" &&
            habit.lastDay !== null &&
            weekday(habit.lastDay) === 7,
        ),
      ),
  },
  {
    ...base,
    id: "friday-the-13th",
    name: "Friday the 13th",
    description: "Log an activity on a Friday the 13th.",
    tier: "silver",
    evaluate: (facts) =>
      loggedOn(facts, (date) => date.endsWith("-13") && weekday(date) === 5),
  },
  {
    ...base,
    id: "overgrown",
    name: "Overgrown",
    description: "Have 12 active habits at once.",
    tier: "gold",
    evaluate: (facts) =>
      countTo(mostActiveAtOnce(facts.habits, facts.input.today), 12),
  },
  {
    // "Open the app and do nothing" is not tracked, so this is a gap of 30
    // or more days with no logs between two log days (badges-plan.md
    // section 9). Counted like Welcome Back.
    ...base,
    id: "zen-master",
    name: "Zen Master",
    description: "Log nothing for a full month, then log again.",
    tier: "silver",
    evaluate: (facts) => yesNo(longestQuietSpell(logDays(facts)) >= 30),
  },
  {
    ...base,
    id: "the-long-wait",
    name: "The Long Wait",
    description: "Create a habit that starts 6 or more months in the future.",
    tier: "silver",
    evaluate: (facts) => yesNo(startsMuchLater(facts)),
  },
];
