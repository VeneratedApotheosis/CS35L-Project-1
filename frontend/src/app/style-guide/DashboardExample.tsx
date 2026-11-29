"use client"

import { useState } from "react"
import type { DashboardSummary } from "@/lib/dashboard"
import { DashboardView } from "@/views/dashboard/DashboardView"
import { SAMPLE_TODAY, sampleDashboard } from "@/views/dashboard/sampleDashboard"

/** The whole Dashboard with demo data. Log today adds one to that habit's period here, and nothing is saved. */
export function DashboardExample() {
  const [data, setData] = useState<DashboardSummary>(sampleDashboard)
  const logToday = (id: string) => setData((current) => ({
    ...current,
    habits: current.habits.map((habit) => habit.id === id && habit.period
      ? { ...habit, period: { ...habit.period, count: habit.period.count + 1 } }
      : habit),
  }))
  return (
    <div className="dashboard stack-lg">
      <DashboardView data={data} today={SAMPLE_TODAY} onLogToday={logToday} />
      <button type="button" className="button button--ghost button--sm self-start" onClick={() => setData(sampleDashboard)}>
        Reset the demo
      </button>
    </div>
  )
}
