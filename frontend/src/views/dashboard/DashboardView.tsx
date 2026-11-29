"use client"

import Link from "next/link"
import { Card } from "@/components/Card"
import type { DashboardSummary } from "@/lib/dashboard"
import { ActivityChart } from "./ActivityChart"
import { AttentionList } from "./AttentionList"
import { DashboardHero } from "./DashboardHero"
import { RecentlyFinished } from "./RecentlyFinished"
import { StreakList } from "./StreakList"
import { ThisPeriod } from "./ThisPeriod"

export interface DashboardViewProps {
  data: DashboardSummary
  /** The profile's today, or "" until it loads (Log today waits for it). */
  today: string
  onLogToday: (habitId: string) => void
  loggingDisabled?: boolean
}

/** The Dashboard drawn from its data only, so the style guide can show it with sample data. */
export function DashboardView({ data, today, onLogToday, loggingDisabled = false }: DashboardViewProps) {
  return (
    <>
      <DashboardHero data={data} />
      <ActivityChart data={data} />
      <ThisPeriod habits={data.habits} today={today} onLogToday={onLogToday} loggingDisabled={loggingDisabled} />
      <AttentionList habits={data.needs_attention} />
      {data.habits.length > 0 ? (
        <StreakList habits={data.habits} bestId={data.best_streak?.id} />
      ) : (
        <Card className="stack-md">
          <h2 className="text-h2">{data.finished.length > 0 ? "No active habits" : "No active habits yet"}</h2>
          <p className="text-body text-secondary">Create a habit to start building your streaks, one period at a time.</p>
          <Link href="/create" className="button button--primary button--md self-start">Create a habit</Link>
        </Card>
      )}
      <RecentlyFinished habits={data.finished} />
    </>
  )
}
