import Link from "next/link"
import { Check } from "lucide-react"
import { Button } from "@/components/Button"
import { ProgressBar } from "@/components/ProgressBar"
import type { DashboardHabit } from "@/lib/dashboard"
import { habitHref } from "@/lib/paths"
import { daysBetween } from "@/views/garden/HabitCard"
import { DashboardSection } from "./DashboardSection"

type Due = DashboardHabit & { period: NonNullable<DashboardHabit["period"]> }

/** Started habits whose goal for this period is not met yet: the period that ends first, then the least done. */
export function dueThisPeriod(habits: readonly DashboardHabit[]): Due[] {
  return habits
    .filter((habit): habit is Due => habit.state === "active" && habit.period !== undefined && habit.period.count < habit.period.target)
    .toSorted((a, b) => a.period.end.localeCompare(b.period.end)
      || a.period.count / a.period.target - b.period.count / b.period.target
      || a.name.localeCompare(b.name))
}

/** The same words as the Garden. The period's `end` is the first day after it. */
export function timeLeft(today: string, end: string): string {
  if (!today) return "This period"
  const left = daysBetween(today, end)
  return left <= 0 ? "Ends today" : `${left} ${left === 1 ? "day" : "days"} left`
}

/** What still needs doing this period, each with a Log today button. */
export function ThisPeriod({ habits, today, onLogToday, loggingDisabled }: {
  habits: readonly DashboardHabit[]
  today: string
  onLogToday: (habitId: string) => void
  loggingDisabled: boolean
}) {
  if (!habits.some((habit) => habit.state === "active" && habit.period)) return null
  const due = dueThisPeriod(habits)
  return (
    <DashboardSection id="dashboard-period" title="This period">
      {due.length > 0 ? (
        <ul className="dashboard-habits">
          {due.map((habit) => (
            <li key={habit.id} className="dashboard-habit dashboard-habit--due">
              <div className="dashboard-habit__head">
                <Link className="dashboard-name garden-link garden-name" href={habitHref(habit.id)}>{habit.name}</Link>
                <Button variant="secondary" size="sm" icon={Check} disabled={loggingDisabled || !today}
                  aria-label={`Log today: ${habit.name}`} onClick={() => onLogToday(habit.id)}>Log</Button>
              </div>
              <ProgressBar label={`${habit.name} this period`} caption={timeLeft(today, habit.period.end)}
                count={habit.period.count} target={habit.period.target} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="dashboard-empty text-body text-secondary">Every goal this period is met. Nice work.</p>
      )}
    </DashboardSection>
  )
}
