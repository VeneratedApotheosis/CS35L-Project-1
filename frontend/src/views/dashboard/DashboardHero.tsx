import Link from "next/link"
import { Check } from "lucide-react"
import type { DashboardHabit, DashboardSummary } from "@/lib/dashboard"
import { habitHref } from "@/lib/paths"
import { DashboardRing } from "./DashboardRing"
import { GardenHealth } from "./GardenHealth"

type Started = DashboardHabit & { period: NonNullable<DashboardHabit["period"]> }

/** Up to this target a habit's progress is one pill per log; above it, one continuous bar. */
const MAX_PILLS = 7

/** Started habits for the goals card: those still short of the goal first (least done first), then the met ones. */
export function goalRows(habits: readonly DashboardHabit[]): Started[] {
  const done = (habit: Started) => Math.min(1, habit.period.count / habit.period.target)
  return habits
    .filter((habit): habit is Started => habit.state === "active" && habit.period !== undefined)
    .toSorted((a, b) => done(a) - done(b) || a.name.localeCompare(b.name))
}

/** One habit's progress this period: short pills (or a bar for a large target) and "1/3". */
function GoalRow({ habit }: { habit: Started }) {
  const { count, target } = habit.period
  const met = count >= target
  return (
    <li className={`dashboard-goal${met ? " dashboard-goal--met" : ""}`}>
      <Link className="dashboard-goal__name garden-link" href={habitHref(habit.id)}>{habit.name}</Link>
      <span className="dashboard-goal__pills" aria-hidden="true">
        {target <= MAX_PILLS
          ? Array.from({ length: target }, (_, step) => <span key={step} className={step < count ? "is-done" : undefined} />)
          : <span className="dashboard-goal__bar"><span style={{ width: `${Math.min(100, (count / target) * 100)}%` }} /></span>}
      </span>
      <span className="dashboard-goal__count text-body-sm">
        {met && <Check aria-hidden="true" />}{count}/{target}
        <span className="sr-only">{met ? ", goal met" : ""}</span>
      </span>
    </li>
  )
}

/** The goals met this period as a ring, and each started habit's progress beside it in a short box that scrolls. */
function GoalsCard({ habits }: { habits: readonly DashboardHabit[] }) {
  const rows = goalRows(habits)
  const met = rows.filter((habit) => habit.period.count >= habit.period.target).length
  const logged = rows.reduce((sum, habit) => sum + Math.min(habit.period.count, habit.period.target), 0)
  const needed = rows.reduce((sum, habit) => sum + habit.period.target, 0)
  return (
    <div className="dashboard-card dashboard-goals">
      <dl className="dashboard-goals__overall">
        <div>
          <dt className="dashboard-card__title">Goals met this period</dt>
          <dd><DashboardRing label="Goals met this period" value={rows.length ? met / rows.length : null}
            text={rows.length ? `${met}/${rows.length}` : "—"} className="dashboard-ring--md" /></dd>
          <dd className="text-body-sm text-secondary">{rows.length ? `${logged} of ${needed} logs done` : "No habit has started yet"}</dd>
        </div>
      </dl>
      {rows.length > 0 && (
        // Focusable so the list can be scrolled from the keyboard.
        <div className="dashboard-goals__scroll" role="region" aria-label="Each habit this period" tabIndex={0}>
          <ul className="dashboard-goals__list" aria-label="This period by habit, least done first">
            {rows.map((habit) => <GoalRow key={habit.id} habit={habit} />)}
          </ul>
        </div>
      )}
    </div>
  )
}

/** The top of the Dashboard: the goals met this period, and the garden's health. */
export function DashboardHero({ data }: { data: DashboardSummary }) {
  return (
    <div className="dashboard-hero">
      <GoalsCard habits={data.habits} />
      <div className="dashboard-card"><GardenHealth habits={data.habits} /></div>
    </div>
  )
}
