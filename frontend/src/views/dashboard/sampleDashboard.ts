import type { DashboardHabit, DashboardSummary, FinishedHabit } from "@/lib/dashboard"

/** "Today" for the sample: a Saturday, so the weekly habits end tomorrow. */
export const SAMPLE_TODAY = "2026-11-28"

const habit = (patch: Partial<DashboardHabit> & Pick<DashboardHabit, "id" | "name">): DashboardHabit => ({
  plant_type: "pothos", state: "active", streak: 0, consistency: 1, health: "healthy", stage: 2,
  period: { count: 0, target: 3, end: "2026-11-30" }, ...patch,
})

const habits: DashboardHabit[] = [
  habit({ id: "sample-read", name: "Read before bed", plant_type: "monstera", streak: 6, stage: 3, period: { count: 3, target: 3, end: "2026-11-30" } }),
  habit({ id: "sample-run", name: "Morning run", plant_type: "snake_plant", streak: 4, stage: 2, period: { count: 1, target: 3, end: "2026-11-30" } }),
  habit({ id: "sample-water", name: "Drink water", plant_type: "pilea", streak: 3, stage: 4, period: { count: 0, target: 1, end: "2026-11-29" } }),
  habit({ id: "sample-guitar", name: "Practice guitar", plant_type: "peace_lily", streak: 2, consistency: 0.5, health: "wilted", stage: 3, period: { count: 2, target: 5, end: "2026-12-01" } }),
  habit({ id: "sample-journal", name: "Journal", plant_type: "rose", streak: 1, consistency: 0.75, health: "slightly_wilted", stage: 2, period: { count: 0, target: 2, end: "2026-12-07" } }),
  habit({ id: "sample-stretch", name: "Stretch", plant_type: "lily", streak: 1, stage: 3, period: { count: 4, target: 4, end: "2026-12-01" } }),
  habit({ id: "sample-spanish", name: "Spanish lessons", plant_type: "philodendron", state: "not_started", stage: 1, period: { count: 0, target: 2, end: "2026-12-14" } }),
]

const finished = (patch: Partial<FinishedHabit> & Pick<FinishedHabit, "id" | "name">): FinishedHabit => ({
  end_date: "2026-11-15", progress: 1, consistency: 1, badge: "gold", ...patch,
})

/** Logs per day from Monday 2 Nov to the sample's today, Saturday 28 Nov: busy weekdays, a quiet weekend. */
const COUNTS = [3, 2, 4, 1, 2, 0, 1, 2, 3, 2, 5, 1, 0, 0, 4, 3, 2, 2, 3, 1, 1, 2, 1, 3, 4, 2, 1]
const daily = COUNTS.map((count, index) => {
  const date = new Date(Date.UTC(2026, 10, 2 + index)).toISOString().slice(0, 10)
  return { date, count }
})

/** A Dashboard with something in every section, for the style guide. */
export const sampleDashboard: DashboardSummary = {
  active_count: habits.length,
  overall_consistency: 0.875,
  daily,
  best_streak: { id: "sample-read", name: "Read before bed", streak: 6 },
  habits,
  needs_attention: habits.filter((item) => item.health !== "healthy").toSorted((a, b) => (a.health === "wilted" ? -1 : 0) - (b.health === "wilted" ? -1 : 0)),
  finished: [
    finished({ id: "sample-meditate", name: "Meditate", end_date: "2026-11-22", plant_type: "pothos", stage: 4 }),
    finished({ id: "sample-cook", name: "Cook at home", end_date: "2026-11-15", progress: 0.82, consistency: 0.75, badge: "silver", plant_type: "kimberly_queen", stage: 4 }),
    finished({ id: "sample-steps", name: "10k steps", end_date: "2026-11-08", progress: 0.45, consistency: 0.25, badge: "none", plant_type: "snake_plant", stage: 2 }),
    finished({ id: "sample-floss", name: "Floss", end_date: "2026-11-01", progress: 0.7, consistency: 0.5, badge: "bronze", plant_type: "lily", stage: 3 }),
  ],
}
