"use client"

import { useState } from "react"
import { Button } from "@/components/Button"
import { formatDate } from "@/lib/goal"
import type { HabitPeriod } from "@/lib/habits"

function lastDay(end: string) {
  const date = new Date(`${end}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() - 1)
  return date.toISOString().slice(0, 10)
}

/** Counts supplied for the caller by the backend, not the group's or another member's logs. */
export function PastPeriods({ periods }: { periods: readonly HabitPeriod[] }) {
  const [all, setAll] = useState(false)
  const completed = periods.filter((period) => period.status === "completed").toSorted((a, b) => b.number - a.number)
  const shown = all ? completed : completed.slice(0, 4)
  return <section className="habit-card stack-md" aria-labelledby="past-periods-heading">
    <h2 id="past-periods-heading" className="text-h3">Past periods</h2>
    <p className="text-body-sm text-secondary">Your own completed periods, newest first. Earlier periods are locked.</p>
    {completed.length === 0 ? <p>Your past periods will appear after your first period ends.</p> : <ol className="past-periods" aria-label="Your completed periods">
      {shown.map((period) => <li key={period.number} aria-label={`Period ${period.number}`}>
        <div><h3 className="text-body">Period {period.number}</h3>
          <p className="text-body-sm text-secondary"><time dateTime={period.start}>{formatDate(period.start)}</time> – <time dateTime={lastDay(period.end)}>{formatDate(lastDay(period.end))}</time></p>
        </div>
        <div><p className="text-body">{period.count}/{period.target} activities</p>
          <p className="text-body-sm text-secondary">{period.met ? "Target met" : "Target not met"}</p></div>
      </li>)}
    </ol>}
    {completed.length > 4 && <Button variant="secondary" className="self-start" aria-expanded={all} onClick={() => setAll(!all)}>{all ? "Show fewer periods" : `Show all ${completed.length} periods`}</Button>}
  </section>
}
