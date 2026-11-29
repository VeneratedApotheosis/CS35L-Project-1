import type { DashboardHabit } from "@/lib/dashboard"

const HEALTH = [
  { key: "healthy", label: "Healthy" },
  { key: "slightly_wilted", label: "Slightly wilted" },
  { key: "wilted", label: "Wilted" },
] as const

/** The garden's health: one bar split by how many started plants are healthy, slightly wilted or wilted, with each count in text. */
export function GardenHealth({ habits }: { habits: readonly DashboardHabit[] }) {
  const started = habits.filter((habit) => habit.state === "active")
  const counts = HEALTH.map(({ key, label }) => ({ key, label, count: started.filter((habit) => habit.health === key).length }))
  return (
    <div className="dashboard-health">
      <p className="dashboard-card__title" id="dashboard-health-title">Garden health</p>
      {started.length > 0 ? (
        <>
          <div className="dashboard-health__bar" aria-hidden="true">
            {counts.filter(({ count }) => count > 0).map(({ key, count }) => (
              <span key={key} className={`dashboard-health__part dashboard-health__part--${key}`} style={{ flexGrow: count }} />
            ))}
          </div>
          <ul className="dashboard-health__legend text-body-sm" aria-labelledby="dashboard-health-title">
            {counts.map(({ key, label, count }) => (
              <li key={key}><span className={`dashboard-health__dot dashboard-health__part--${key}`} aria-hidden="true" />{count} {label.toLowerCase()}</li>
            ))}
          </ul>
        </>
      ) : (
        <p className="text-body-sm text-secondary">No habit has started yet</p>
      )}
    </div>
  )
}
