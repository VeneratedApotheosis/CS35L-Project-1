import Link from "next/link"
import type { DashboardHabit } from "@/lib/dashboard"
import { habitHref } from "@/lib/paths"
import { DashboardPlant } from "./DashboardPlant"
import { DashboardSection } from "./DashboardSection"

const healthLabels = { wilted: "Wilted", slightly_wilted: "Slightly wilted", healthy: "Ready for a little care" }

/** Habits whose plant is not healthy, each with its own plant drawn at its wilt. */
export function AttentionList({ habits }: { habits: readonly DashboardHabit[] }) {
  return (
    <DashboardSection id="dashboard-attention" title="A little attention">
      {habits.length > 0 ? (
        <ul className="dashboard-habits">
          {habits.map((habit) => (
            <li key={habit.id} className="dashboard-habit dashboard-habit--plant">
              <DashboardPlant habit={habit} />
              <div className="dashboard-habit__text">
                <Link className="dashboard-name garden-link garden-name" href={habitHref(habit.id)}>{habit.name}</Link>
                <span className="text-body-sm text-secondary">{healthLabels[habit.health]}</span>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="dashboard-empty text-body text-secondary">Nothing needs extra attention right now. Keep growing at your own pace.</p>
      )}
    </DashboardSection>
  )
}
