import Link from "next/link"
import { Leaf } from "lucide-react"
import type { DashboardHabit } from "@/lib/dashboard"
import { habitHref } from "@/lib/paths"
import { DashboardSection } from "./DashboardSection"
import { periods } from "./format"

/** How many streaks the Dashboard shows: two full rows of three. The Garden has every habit. */
export const STREAK_ROWS = 6

/** The longest current streaks (the backend sorts them), with the best one marked. */
export function StreakList({ habits, bestId }: { habits: readonly DashboardHabit[]; bestId?: string }) {
  return (
    <DashboardSection id="dashboard-streaks" title="Current streaks"
      more={habits.length > STREAK_ROWS ? { href: "/", label: `See all ${habits.length} in your Garden` } : undefined}>
      <ul className="dashboard-habits">
        {habits.slice(0, STREAK_ROWS).map((habit) => {
          const best = habit.id === bestId
          return (
            <li key={habit.id} className={`dashboard-habit${best ? " dashboard-habit--best" : ""}`}>
              <div className="dashboard-habit__text">
                <Link className="dashboard-name garden-link garden-name" href={habitHref(habit.id)}>{habit.name}</Link>
                {habit.state === "not_started" && <span className="text-body-sm text-secondary">Not started yet</span>}
                {best && <span className="dashboard-best text-caption"><Leaf aria-hidden="true" />Best streak</span>}
              </div>
              <span className="dashboard-streak text-body">{periods(habit.streak)}</span>
            </li>
          )
        })}
      </ul>
    </DashboardSection>
  )
}
