"use client"

import { useState } from "react"
import Link from "next/link"
import type { DashboardSummary } from "@/lib/dashboard"
import { habitHref } from "@/lib/paths"
import { periods } from "./format"

type Day = { date: string; count: number }

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]

/** A date `days` after `iso`, in UTC so no timezone moves it. */
function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

const dayLabel = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString(undefined, {
  weekday: "short", month: "short", day: "numeric", timeZone: "UTC",
})

/** How dark a day is: 0 for none, then 1, 2, 3, and 4 for four logs or more. */
export const activityLevel = (count: number) => Math.min(4, count)

/**
 * The backend's days (from a Monday up to today) as weeks of Monday to Sunday. The days after today
 * in this week are filled in with null counts, so they draw as empty slots.
 */
export function activityWeeks(days: readonly Day[]): { date: string; count: number | null }[][] {
  if (days.length === 0) return []
  const padded: { date: string; count: number | null }[] = [...days]
  while (padded.length % 7 !== 0) padded.push({ date: addDays(padded.at(-1)!.date, 1), count: null })
  return Array.from({ length: padded.length / 7 }, (_, week) => padded.slice(week * 7, week * 7 + 7))
}

const logs = (count: number) => `${count} ${count === 1 ? "log" : "logs"}`

const percent = (rate: number) => new Intl.NumberFormat(undefined, { style: "percent", maximumFractionDigits: 1 }).format(rate)

/** The last four weeks of logs as a calendar, beside a header and a row of the overall numbers. */
export function ActivityChart({ data }: { data: DashboardSummary }) {
  const [selected, setSelected] = useState<string | null>(null)
  const days = data.daily ?? []
  const weeks = activityWeeks(days)
  const total = days.reduce((sum, day) => sum + day.count, 0)
  const activeDays = days.filter((day) => day.count > 0).length
  const today = days.at(-1)?.date
  const selectedDay = days.find((day) => day.date === selected)
  const describe = (date: string, count: number) => `${dayLabel(date)}${date === today ? " (today)" : ""}: ${logs(count)}`
  return (
    <section className="dashboard-card dashboard-activity" aria-labelledby="dashboard-activity">
      <div className="dashboard-activity__main">
        <header className="dashboard-activity__head">
          <h2 className="dashboard-card__title" id="dashboard-activity">Last 4 weeks</h2>
          {days.length > 0 && <p className="text-body-sm text-secondary">{logs(total)} on {activeDays} of {days.length} days</p>}
        </header>
        <dl className="dashboard-activity__stats">
          <div className="dashboard-stat">
            <dt className="dashboard-stat__label">Active habits</dt>
            <dd className="dashboard-stat__number">{data.active_count}</dd>
          </div>
          <div className="dashboard-stat">
            <dt className="dashboard-stat__label">Best current streak</dt>
            <dd className="dashboard-stat__number">{data.best_streak ? periods(data.best_streak.streak) : "—"}</dd>
            {data.best_streak && (
              <dd className="dashboard-stat__note text-body-sm"><Link className="garden-link" href={habitHref(data.best_streak.id)}>{data.best_streak.name}</Link></dd>
            )}
          </div>
          <div className="dashboard-stat">
            <dt className="dashboard-stat__label">Overall consistency</dt>
            <dd className="dashboard-stat__number">{data.overall_consistency === null ? "—" : percent(data.overall_consistency)}</dd>
          </div>
        </dl>
      </div>
      {weeks.length > 0 && (
        <div className="dashboard-activity__calendar">
          <table className="dashboard-activity__grid">
            <caption className="sr-only">Logs on each day of the last four weeks</caption>
            <thead>
              <tr>{WEEKDAYS.map((day) => (
                <th key={day} scope="col" abbr={day}><span aria-hidden="true">{day[0]}</span><span className="sr-only">{day}</span></th>
              ))}</tr>
            </thead>
            <tbody>
              {weeks.map((week) => (
                <tr key={week[0].date}>
                  {week.map((day) => day.count === null ? (
                    <td key={day.date}><span className="dashboard-activity__day dashboard-activity__day--future" aria-hidden="true" /></td>
                  ) : (
                    <td key={day.date}>
                      <button type="button" className="dashboard-activity__day" data-level={activityLevel(day.count)}
                        data-today={day.date === today || undefined} title={`${dayLabel(day.date)}: ${logs(day.count)}`}
                        aria-pressed={day.date === selected}
                        onClick={() => setSelected(day.date === selected ? null : day.date)}>
                        <span className="sr-only">{describe(day.date, day.count)}</span>
                      </button>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="dashboard-activity__readout text-body-sm" aria-live="polite">
            {selectedDay ? describe(selectedDay.date, selectedDay.count) : "Tap a day to see its logs."}
          </p>
          <div className="dashboard-activity__legend text-caption" aria-hidden="true">
            <span>Less</span>
            {[0, 1, 2, 3, 4].map((level) => <span key={level} className="dashboard-activity__day" data-level={level} />)}
            <span>More</span>
          </div>
        </div>
      )}
    </section>
  )
}
