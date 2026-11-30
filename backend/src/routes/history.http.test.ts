import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "../app.js";
import { fakeSupabase, GOOD_TOKEN, TEST_USER } from "../test/fakeSupabase.js";

vi.mock("../lib/supabase.js", async () => {
  const { fakeSupabase } = await import("../test/fakeSupabase.js");
  return { createUserClient: () => fakeSupabase.client };
});

const auth = `Bearer ${GOOD_TOKEN}`;

const profile = {
  id: TEST_USER.id,
  display_name: "Sam",
  avatar_url: null,
  timezone: "America/Los_Angeles",
};

// Weekly for 4 weeks from Oct 5, so it ended on Nov 2.
const habit = (id: string, extra: object = {}) => ({
  id,
  name: id,
  description: null,
  plant_type: "pothos",
  target_count: 1,
  interval_count: 1,
  interval_unit: "week",
  num_periods: 4,
  start_date: "2026-10-05",
  ...extra,
});

const log = (id: string, habit_id: string, occurred_on: string) => ({
  id,
  habit_id,
  occurred_on,
});

const get = (query = "") =>
  request(app).get(`/me/history${query}`).set("Authorization", auth);

beforeEach(() => {
  fakeSupabase.reset();
  vi.useFakeTimers({ toFake: ["Date"] });
  // Mon 30 Nov 2026 in Los Angeles.
  vi.setSystemTime(new Date("2026-12-01T03:00:00Z"));
  fakeSupabase.setResult("profiles", "select", { data: profile, error: null });
  fakeSupabase.setResult("habits", "select", { data: [], error: null });
  fakeSupabase.setResult("activity_logs", "select", { data: [], error: null });
  fakeSupabase.setResult("shared_habits", "select", { data: [], error: null });
});

afterEach(() => vi.useRealTimers());

describe("GET /me/history", () => {
  it("needs a token", async () => {
    const res = await request(app).get("/me/history");
    expect(res.status).toBe(401);
  });

  it("returns an empty page and summary for a new user", async () => {
    const res = await get();
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      summary: {
        finished: 0,
        by_level: { gold: 0, silver: 0, bronze: 0, none: 0 },
        total_logs: 0,
        average_final_progress: null,
        next_end_date: null,
      },
      habits: [],
      total: 0,
      limit: 20,
      offset: 0,
    });
  });

  it("lists finished habits with their final numbers, own habits only", async () => {
    fakeSupabase.setResult("habits", "select", {
      data: [habit("a"), habit("b", { start_date: "2026-11-23" })],
      error: null,
    });
    fakeSupabase.setResult("activity_logs", "select", {
      data: ["2026-10-05", "2026-10-12", "2026-10-19", "2026-10-26"].map(
        (date, i) => log(`l${i}`, "a", date),
      ),
      error: null,
    });

    const res = await get();

    expect(res.status).toBe(200);
    expect(res.body.total).toBe(1);
    expect(res.body.summary).toMatchObject({
      finished: 1,
      next_end_date: "2026-12-21",
    });
    expect(res.body.habits).toEqual([
      expect.objectContaining({
        id: "a",
        badge: "gold",
        last_day: "2026-11-01",
        total_logs: 4,
        best_streak: 4,
      }),
    ]);
    const [query] = fakeSupabase.callsFor("habits", "select");
    expect(query?.filter).toEqual({ column: "owner_id", value: TEST_USER.id });
  });

  it("filters by level and pages after filtering", async () => {
    fakeSupabase.setResult("habits", "select", {
      data: [habit("x"), habit("y"), habit("z")],
      error: null,
    });

    const res = await get("?level=none&limit=1&offset=1");

    expect(res.status).toBe(200);
    expect(res.body.total).toBe(3);
    expect(res.body.habits.map((h: { id: string }) => h.id)).toEqual(["y"]);
    expect(res.body.summary.finished).toBe(3);
  });

  it("rejects an unknown level or sort", async () => {
    expect((await get("?level=platinum")).status).toBe(400);
    expect((await get("?sort=random")).status).toBe(400);
  });

  it("returns a 500 when the habits cannot be read", async () => {
    fakeSupabase.setResult("habits", "select", {
      data: null,
      error: { message: "boom" },
    });
    const res = await get();
    expect(res.status).toBe(500);
    expect(res.body.error.message).toBe("Could not load your history");
  });
});

describe("GET /me/history with shared habits (#342)", () => {
  function sharedFixture() {
    fakeSupabase.setResult("shared_habits", "select", {
      data: [
        {
          ...habit("shared"),
          owner_id: TEST_USER.id,
          join_by: "2026-10-04",
          join_code: null,
          max_members: 5,
          created_at: "2026-10-01T00:00:00Z",
        },
      ],
      error: null,
    });
    fakeSupabase.setResult("shared_habit_members_info", "select", {
      data: [
        {
          user_id: TEST_USER.id,
          timezone: "Pacific/Kiritimati",
          joined_at: "2026-10-01",
          is_owner: true,
          display_name: "Sam",
        },
        {
          user_id: "other",
          timezone: "Pacific/Honolulu",
          joined_at: "2026-10-02",
          is_owner: false,
          display_name: "Ella",
        },
      ],
      error: null,
    });
    fakeSupabase.setResult("shared_habit_member_logs", "select", {
      data: ["2026-10-05", "2026-10-12", "2026-10-19", "2026-10-26"].map(
        (occurred_on) => ({ user_id: TEST_USER.id, occurred_on, count: 1 }),
      ),
      error: null,
    });
  }
  it("includes mixed results, pages after combining, and never uses someone else's logs as the caller's", async () => {
    sharedFixture();
    fakeSupabase.setResult("habits", "select", {
      data: [habit("personal")],
      error: null,
    });
    const res = await get("?limit=1&offset=1");
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    expect(res.body.summary.finished).toBe(2);
    expect(res.body.habits[0]).toMatchObject({
      id: "shared",
      shared: true,
      badge: "gold",
      final_progress: 1,
      total_logs: 4,
      stage: 3,
      health: "slightly_wilted",
    });
    expect(res.body.habits[0].log_days).toBeUndefined();
    expect(
      fakeSupabase.callsFor("shared_habits", "select")[0]?.filter,
    ).toBeUndefined(); // RLS membership, not ownership.
  });
  it("does not finish a group until the westernmost member reaches its end", async () => {
    sharedFixture();
    vi.setSystemTime(new Date("2026-11-02T00:30:00Z"));
    const res = await get();
    expect(res.status).toBe(200);
    expect(res.body.habits).toEqual([]);
    vi.setSystemTime(new Date("2026-11-03T00:30:00Z"));
    expect((await get()).body.habits[0]).toMatchObject({
      id: "shared",
      badge: "gold",
    });
  });
  it("excludes a departed member even if a list snapshot still contains the habit", async () => {
    sharedFixture();
    fakeSupabase.setResult("shared_habit_members_info", "select", {
      data: [{ user_id: "other", timezone: "UTC" }],
      error: null,
    });
    const res = await get();
    expect(res.status).toBe(200);
    expect(res.body.habits).toEqual([]);
  });
  it("surfaces shared data failures instead of returning misleading personal-only history", async () => {
    fakeSupabase.setResult("shared_habits", "select", {
      data: null,
      error: { message: "offline" },
    });
    expect((await get()).status).toBe(500);
  });
});
