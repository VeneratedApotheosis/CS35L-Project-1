import { api } from "./api"
import { habitKeys } from "./habits"

/** Final results supplied by GET /dashboard; badge eligibility stays in the backend. */
export interface FinishedHabit {
  id: string
  name: string
  end_date: string
  progress: number | null
  consistency: number | null
  badge: "gold" | "silver" | "bronze" | "none"
  /** The plant, at its final stage. Optional: an older backend leaves them out. */
  plant_type?: string
  stage?: 1 | 2 | 3 | 4
}

/** An active habit (started or not) as GET /dashboard lists it. */
export interface DashboardHabit {
  id: string
  name: string
  plant_type: string
  state: "not_started" | "active" | "expired"
  streak: number
  /** 0 to 1, or null before the habit has finished a period. */
  consistency: number | null
  health: "healthy" | "slightly_wilted" | "wilted"
  /**
   * The plant's stage, and the period that holds today (logs so far, the target, and the first day
   * after it). Optional because the frontend and backend deploy separately: an older backend leaves
   * them out, and the page then skips what needs them.
   */
  stage?: 1 | 2 | 3 | 4
  period?: { count: number; target: number; end: string }
}

/** GET /dashboard. Every number is calculated by the backend. */
export interface DashboardSummary {
  active_count: number
  overall_consistency: number | null
  best_streak: { id: string; name: string; streak: number } | null
  habits: DashboardHabit[]
  needs_attention: DashboardHabit[]
  finished: FinishedHabit[]
  /**
   * Logs per day on every habit, from the Monday three weeks before this week's up to today.
   * Optional: an older backend leaves it out, and the activity chart is not drawn.
   */
  daily?: { date: string; count: number }[]
}

// Share the existing habit invalidation prefix, so creation and timezone
// changes refresh this summary as well as the Garden and habit detail queries.
export const dashboardKey = (userId: string) => [...habitKeys.all(userId), "dashboard"] as const

export function getDashboard(): Promise<DashboardSummary> {
  return api.get<DashboardSummary>("/dashboard")
}
