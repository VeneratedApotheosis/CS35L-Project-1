import { describe, expect, it } from "vitest";
import { check, fullMonth, habit, times } from "../../test/badgeHabits.js";
import { BADGES } from "./catalog.js";
import type { BadgeInput } from "./types.js";

// A log for `date` saved at `time` (UTC unless the timestamp says otherwise).
const at = (date: string, time: string) => ({
  occurred_on: date,
  created_at: `${date}T${time}Z`,
});

const earns = (id: string, over: Partial<BadgeInput>) =>
  check(over).earned.has(id);

describe("secret catalog", () => {
  it("has the 15 secrets of badges-ideas.md plus 100%, without Fashionably Late", () => {
    const secrets = BADGES.filter((badge) => badge.secret);
    expect(secrets).toHaveLength(16);
    for (const badge of secrets) expect(badge.chapter).toBe("secret");
    expect(secrets.map((badge) => badge.name)).not.toContain(
      "Fashionably Late",
    );
  });
});

describe("Early Bird, Night Owl and Midnight Gardener", () => {
  const logged = (time: string, timezone: string | null = null) =>
    check({ timezone, habits: [habit({ logs: [at("2026-11-10", time)] })] })
      .earned;

  it("earns Early Bird from 4:00 to 5:59", () => {
    expect(logged("04:00:00").has("early-bird")).toBe(true);
    expect(logged("05:59:59").has("early-bird")).toBe(true);
    expect(logged("06:00:00").has("early-bird")).toBe(false);
  });

  it("earns Night Owl from midnight to 3:59, and not Early Bird with it", () => {
    const earned = logged("03:59:00");
    expect(earned.has("night-owl")).toBe(true);
    expect(earned.has("early-bird")).toBe(false);
    expect(logged("04:00:00").has("night-owl")).toBe(false);
    expect(logged("23:59:00").has("night-owl")).toBe(false);
  });

  it("earns Midnight Gardener up to 0:05", () => {
    expect(logged("00:05:59").has("midnight-gardener")).toBe(true);
    expect(logged("00:06:00").has("midnight-gardener")).toBe(false);
  });

  it("uses the profile timezone", () => {
    // 23:59 UTC is 15:59 in Los Angeles, and 08:30 UTC is 00:30 there.
    const zone = "America/Los_Angeles";
    expect(logged("23:59:00", zone).has("night-owl")).toBe(false);
    expect(logged("08:30:00", zone).has("night-owl")).toBe(true);
  });
});

describe("New Year, New Me", () => {
  it("earns it for a habit created on January 1st", () => {
    const habits = [habit({ created_at: "2027-01-01T12:00:00Z" })];
    expect(earns("new-year-new-me", { habits })).toBe(true);
  });

  it("uses the local date it was created", () => {
    // 5 AM UTC on Jan 1 is still Dec 31 in Los Angeles.
    const habits = [habit({ created_at: "2027-01-01T05:00:00Z" })];
    expect(earns("new-year-new-me", { habits })).toBe(true);
    expect(
      earns("new-year-new-me", { habits, timezone: "America/Los_Angeles" }),
    ).toBe(false);
  });
});

describe("Leap of Faith and Friday the 13th", () => {
  it("earns Leap of Faith for a log on February 29th", () => {
    const leap = habit({ start_date: "2024-02-26", logs: ["2024-02-29"] });
    const plain = habit({ start_date: "2025-02-24", logs: ["2025-02-28"] });
    expect(earns("leap-of-faith", { habits: [leap] })).toBe(true);
    expect(earns("leap-of-faith", { habits: [plain] })).toBe(false);
  });

  it("earns Friday the 13th only on a Friday", () => {
    // 13 Nov 2026 is a Friday, and 13 Oct 2026 a Tuesday.
    const friday = habit({ logs: ["2026-11-13"] });
    const tuesday = habit({ start_date: "2026-10-12", logs: ["2026-10-13"] });
    expect(earns("friday-the-13th", { habits: [friday] })).toBe(true);
    expect(earns("friday-the-13th", { habits: [tuesday] })).toBe(false);
  });
});

describe("Lucky Seven", () => {
  it("earns it for 7 logs on one day, across habits", () => {
    const habits = [
      habit({ logs: times("2026-11-03", 4) }),
      habit({ logs: times("2026-11-03", 3) }),
    ];
    expect(earns("lucky-seven", { habits })).toBe(true);
  });

  it("shows 6 of 7", () => {
    const habits = [habit({ logs: times("2026-11-03", 6) })];
    expect(check({ habits }).progress.get("lucky-seven")).toEqual({
      count: 6,
      target: 7,
    });
  });
});

describe("Procrastinator", () => {
  const savedOn = (saved: string, dates: string[]) =>
    dates.map((date) => ({
      occurred_on: date,
      created_at: `${saved}T12:00:00Z`,
    }));
  const week = ["2026-11-03", "2026-11-04", "2026-11-05", "2026-11-06"];

  it("earns it for 5 backdated logs saved on the same day", () => {
    const logs = savedOn("2026-11-10", [...week, "2026-11-07"]);
    expect(earns("procrastinator", { habits: [habit({ logs })] })).toBe(true);
  });

  it("does not count 4, or a log saved on its own day", () => {
    const logs = savedOn("2026-11-10", [...week, "2026-11-10"]);
    const result = check({ habits: [habit({ logs })] });
    expect(result.progress.get("procrastinator")).toEqual({
      count: 4,
      target: 5,
    });
  });

  it("does not count backdated logs saved on different days", () => {
    const logs = [
      ...savedOn("2026-11-10", week),
      ...savedOn("2026-11-11", ["2026-11-07"]),
    ];
    expect(earns("procrastinator", { habits: [habit({ logs })] })).toBe(false);
  });
});

describe("Nice, Blaze It and Over 9000", () => {
  it("counts every log toward each", () => {
    const habits = [habit({ logs: times("2026-11-03", 68) })];
    const progress = check({ habits }).progress;
    expect(progress.get("nice")).toEqual({ count: 68, target: 69 });
    expect(progress.get("blaze-it")).toEqual({ count: 68, target: 420 });
    expect(progress.get("over-9000")).toEqual({ count: 68, target: 9001 });
  });

  it("earns Nice on the 69th log", () => {
    const habits = [habit({ logs: times("2026-11-03", 69) })];
    expect(earns("nice", { habits })).toBe(true);
  });
});

describe("Sunday Best", () => {
  const after = "2026-12-05";

  it("earns it for a Gold habit whose last day is a Sunday", () => {
    // Monday 2 Nov for 4 weeks: the last day is Sunday 29 Nov.
    const habits = [habit({ logs: fullMonth })];
    expect(earns("sunday-best", { today: after, habits })).toBe(true);
  });

  it("does not count a habit that ends on another day", () => {
    // Tuesday 3 Nov for 4 weeks: the last day is Monday 30 Nov.
    const habits = [habit({ start_date: "2026-11-03", logs: fullMonth })];
    expect(earns("sunday-best", { today: after, habits })).toBe(false);
  });

  it("does not count a Silver", () => {
    // Every log done, but none in the last week: 75% consistency.
    const logs = [
      ...times("2026-11-03", 6),
      ...times("2026-11-10", 3),
      ...times("2026-11-17", 3),
    ];
    const result = check({ today: after, habits: [habit({ logs })] });
    expect(result.earned.has("first-harvest")).toBe(true);
    expect(result.earned.has("sunday-best")).toBe(false);
  });

  it("does not count a habit that ended without a medal", () => {
    expect(earns("sunday-best", { today: after, habits: [habit()] })).toBe(
      false,
    );
  });
});

describe("Overgrown", () => {
  it("earns it for 12 active habits at once", () => {
    const habits = Array.from({ length: 12 }, () => habit());
    expect(earns("overgrown", { habits })).toBe(true);
  });

  it("shows 11 of 12", () => {
    const habits = Array.from({ length: 11 }, () => habit());
    expect(check({ habits }).progress.get("overgrown")).toEqual({
      count: 11,
      target: 12,
    });
  });
});

describe("Zen Master", () => {
  const gap = (second: string) =>
    check({
      today: "2026-12-05",
      habits: [
        habit({
          interval_unit: "day",
          target_count: 1,
          num_periods: null,
          start_date: "2026-11-01",
          logs: ["2026-11-01", second],
        }),
      ],
    }).earned.has("zen-master");

  it("earns it after 30 days with no logs", () => {
    // Nothing from Nov 2 to Dec 1.
    expect(gap("2026-12-02")).toBe(true);
  });

  it("does not count 29 days", () => {
    expect(gap("2026-12-01")).toBe(false);
  });
});

describe("The Long Wait", () => {
  const starts = (start_date: string) =>
    earns("the-long-wait", {
      habits: [habit({ created_at: "2026-11-02T12:00:00Z", start_date })],
    });

  it("earns it for a habit starting 6 months after it was created", () => {
    expect(starts("2027-05-02")).toBe(true);
  });

  it("does not count a day less", () => {
    expect(starts("2027-05-01")).toBe(false);
  });
});

describe("100%", () => {
  const ids = BADGES.map((badge) => badge.id);
  const without = (...left: string[]) =>
    new Set(ids.filter((id) => !left.includes(id)));

  it("is in the Secret chapter and counts every other badge", () => {
    const badge = BADGES.find((item) => item.id === "hundred-percent")!;
    expect(badge.chapter).toBe("secret");
    expect(badge.secret).toBe(true);
    expect(check().progress.get("hundred-percent")).toEqual({
      count: 0,
      target: ids.length - 1,
    });
  });

  it("is earned in the same check as the last secret", () => {
    // Everything but Night Owl and the badges that count it. The log at 1 AM
    // earns Night Owl, then the meta pass earns the rest.
    const result = check({
      earned: without(
        "night-owl",
        "secret-keeper",
        "truffle-pig",
        "hundred-percent",
      ),
      habits: [habit({ logs: [at("2026-11-10", "01:00:00")] })],
    });
    expect(result.newlyEarned).toEqual(
      expect.arrayContaining([
        "night-owl",
        "secret-keeper",
        "truffle-pig",
        "hundred-percent",
      ]),
    );
  });

  it("counts toward Secret Keeper", () => {
    const earned = new Set(["night-owl", "early-bird", "hundred-percent"]);
    expect(check({ earned }).earned.has("secret-keeper")).toBe(true);
  });

  it("is not needed for Completionist", () => {
    const result = check({
      earned: without("completionist", "hundred-percent"),
    });
    expect(result.earned.has("completionist")).toBe(true);
  });
});
