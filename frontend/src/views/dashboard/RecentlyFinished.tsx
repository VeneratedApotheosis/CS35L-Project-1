import Link from "next/link"
import { MedalIcon } from "@/components/MedalIcon"
import type { FinishedHabit } from "@/lib/dashboard"
import { formatDate } from "@/lib/goal"
import { habitHref } from "@/lib/paths"
import { DashboardPlant } from "./DashboardPlant"
import { DashboardSection } from "./DashboardSection"

/** How many finished habits the Dashboard shows. History has them all. */
export const FINISHED_ROWS = 3

const badgeLabels = { gold: "Gold badge", silver: "Silver badge", bronze: "Bronze badge", none: "No badge" }
const finalPercent = (rate: number | null) => rate === null ? "—"
  : new Intl.NumberFormat(undefined, { style: "percent", maximumFractionDigits: 2 }).format(rate)

function FinishedRow({ habit }: { habit: FinishedHabit }) {
  const noBadge = habit.badge === "none"
  return (
    <li className={`dashboard-habit dashboard-result ${noBadge ? "dashboard-result--no-badge" : "dashboard-result--awarded"}`}>
      {/* The plant at its final stage, with the medal on the pot as on the Garden. Both are pictures: the badge is said in text. */}
      <div className="dashboard-result__picture">
        <DashboardPlant habit={{ id: habit.id, plant_type: habit.plant_type, stage: habit.stage, health: "healthy" }} tall />
        <MedalIcon tier={habit.badge} size="sm" className="dashboard-result__medal" />
      </div>
      <div className="dashboard-result__main">
        <h3 className="dashboard-name garden-name"><Link className="garden-link" href={habitHref(habit.id)}>{habit.name}</Link></h3>
        <span className="sr-only">{badgeLabels[habit.badge]}</span>
        <p className="text-body-sm text-secondary">
          Ended <time dateTime={habit.end_date}>{formatDate(habit.end_date)}</time>
        </p>
        <dl className="dashboard-result-metrics text-body-sm">
          <div><dt className="text-secondary">Final progress</dt><dd className="dashboard-value">{finalPercent(habit.progress)}</dd></div>
          <div><dt className="text-secondary">Final consistency</dt><dd className="dashboard-value">{finalPercent(habit.consistency)}</dd></div>
        </dl>
        {noBadge && <p className="text-body-sm text-secondary">Ended below 60% of the target. Every try teaches something.</p>}
      </div>
    </li>
  )
}

/** The habits that ended most recently, with their plant, medal and final numbers. */
export function RecentlyFinished({ habits }: { habits: readonly FinishedHabit[] }) {
  return (
    <DashboardSection id="dashboard-finished" title="Recently finished"
      more={habits.length > 0 ? { href: "/history", label: "See all in History" } : undefined}>
      {habits.length > 0 ? (
        <ul className="dashboard-habits">
          {habits.slice(0, FINISHED_ROWS).map((habit) => <FinishedRow key={habit.id} habit={habit} />)}
        </ul>
      ) : (
        <p className="dashboard-empty text-body text-secondary">No finished habits yet. When a habit ends, its final results will appear here. Keep growing at your own pace.</p>
      )}
    </DashboardSection>
  )
}
