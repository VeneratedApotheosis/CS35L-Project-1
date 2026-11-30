import { Flame, Users } from "lucide-react"
import { ProgressBar } from "@/components/ProgressBar"
import { formatDate } from "@/lib/goal"
import type { HabitWithStats } from "@/lib/habits"
import { LevelPill } from "@/views/history/HistoryRow"

/** Whole calendar days from one YYYY-MM-DD date to another. UTC avoids 23 and 25 hour days. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)
}

/** A short date without the year, e.g. "Nov 13". Falls back to the ISO string. */
export function shortDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number)
  if (!y || !m || !d) return iso
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: "short", day: "numeric" })
}

/** "week" for a goal every week, and "period" for one every few weeks. */
export function unitWord(habit: HabitWithStats): string {
  return habit.interval_count === 1 ? habit.interval_unit : "period"
}

/** The grey line under the name: how long is left in this period, or the state of a habit that is not running. */
export function remainingLine(habit: HabitWithStats, today: string): string {
  const { state, current_period: period } = habit.stats
  if (state === "expired") return "Finished"
  if (state === "not_started") return `Starts ${formatDate(habit.start_date)}`
  if (!today) return ""
  const left = daysBetween(today, period.end)
  return left <= 0 ? "Ends today" : `${left} ${left === 1 ? "day" : "days"} left this ${unitWord(habit)}`
}

/** Name single-unit periods precisely; multi-unit periods use a neutral label. */
export function progressTitle(habit: HabitWithStats): string {
  if (habit.interval_count !== 1) return "Period progress"
  return { day: "Daily progress", week: "Weekly progress", month: "Monthly progress" }[habit.interval_unit]
}

/** The line at the bottom of the card: how far from the goal, or what to do with a habit that is not running. */
export function encouragement(habit: HabitWithStats): string {
  const { state, current_period: period } = habit.stats
  if (state === "expired") return "See how it went"
  if (state === "not_started") return "Not started yet"
  const left = period.target - period.count
  if (left <= 0) return "Goal reached. Nice work!"
  return left === 1 ? "One more to reach your goal!" : `${left} more to reach your goal`
}

export interface HabitCardProps {
  habit: HabitWithStats
  today: string
  /** The streak in periods, once it has been fetched. */
  streak: number | undefined
  /** For a shared habit: how many people are in it, in the pill where a personal habit has its streak. */
  members?: number
  open?: boolean
}

/**
 * What shows on a plant's card while the pointer is on it: the name and what is left, the streak,
 * this period's progress as pills. The soft card behind it is drawn by the parent, behind the plant;
 * this is the writing on top. A click adds the buttons beside it (see GardenPlant).
 */
export function HabitCard({ habit, today, streak, members, open = false }: HabitCardProps) {
  const { count, target } = habit.stats.current_period
  const remaining = remainingLine(habit, today)
  const level = habit.stats.state === "expired" ? (habit.stats.badge ?? null) : null
  return (
    <div className="garden-card__content">
      <div className="garden-card__header">
        <div className="garden-card__title">
          <h3 className="garden-card__name" title={habit.name} tabIndex={open ? 0 : undefined}>{habit.name}</h3>
          {remaining && (
            <p className={level ? "garden-card__sub garden-card__sub--level" : "garden-card__sub"}>
              {level && <LevelPill level={level} />}
              {remaining}
            </p>
          )}
        </div>
        {members !== undefined && (
          <span className="garden-card__streak">
            <Users size={16} aria-hidden="true" />
            {members} {members === 1 ? "member" : "members"}
          </span>
        )}
        {members === undefined && !level && streak !== undefined && streak > 0 && (
          <span className="garden-card__streak">
            <Flame size={16} aria-hidden="true" />
            <span aria-hidden="true">{streak} {unitWord(habit)}</span>
            <span className="sr-only">{streak} {unitWord(habit)} streak</span>
          </span>
        )}
      </div>
      <div className="garden-card__progress">
        <ProgressBar label={`${habit.name}: current period`} caption={progressTitle(habit)} count={count} target={target} />
      </div>
    </div>
  )
}
