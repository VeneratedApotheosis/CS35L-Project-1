"use client"

import { LoadingSkeleton } from "@/components/LoadingSkeleton"
import { useQuery } from "@tanstack/react-query"
import { useAuth } from "@/auth/useAuth"
import { Button } from "@/components/Button"
import { Card } from "@/components/Card"
import { ApiError } from "@/lib/api"
import { dashboardKey, getDashboard } from "@/lib/dashboard"
import { useActivityLog } from "@/lib/useActivityLog"
import { useProfile } from "@/lib/useProfile"
import { DashboardView } from "./dashboard/DashboardView"

export default function Dashboard() {
  const { user, signOut } = useAuth()
  const query = useQuery({
    queryKey: dashboardKey(user?.id ?? "signed-out"),
    queryFn: getDashboard,
    enabled: Boolean(user),
    retry: false,
    refetchInterval: 60_000,
  })
  const profile = useProfile()
  const { logToday, busy, toast } = useActivityLog()
  const data = query.data
  const unauthorized = query.error instanceof ApiError && query.error.status === 401

  return (
    <main className="dashboard stack-lg">
      <header className="page-header">
        <h1 className="text-h1">Dashboard</h1>
      </header>

      {query.isError && (!query.data || unauthorized) && (
        <Card className="stack-md">
          <div role="alert" className="stack-sm">
            <h2 className="text-h3">{unauthorized ? "Sign in to see your dashboard" : "Couldn't load your dashboard"}</h2>
            <p className="text-body text-secondary">
              {unauthorized ? "Your session has expired. Sign in again to continue." : "Check your connection and try again."}
            </p>
          </div>
          {unauthorized ? (
            <Button className="self-start" onClick={() => void signOut()}>Sign in again</Button>
          ) : (
            <Button variant="secondary" className="self-start" onClick={() => void query.refetch()} disabled={query.isFetching}>
              {query.isFetching ? "Trying again…" : "Try again"}
            </Button>
          )}
        </Card>
      )}

      {query.isError && query.data && !unauthorized && <div className="stack-sm">
        <p role="alert" className="text-body-sm">Couldn&apos;t refresh. Your last saved values are still shown.</p>
        <Button variant="secondary" className="self-start" disabled={query.isFetching} onClick={() => void query.refetch()}>Retry</Button>
      </div>}

      {query.isPending && <LoadingSkeleton label="Loading your dashboard…" />}

      {data && !unauthorized && (
        <DashboardView data={data} today={profile.data?.today ?? ""} loggingDisabled={busy}
          onLogToday={(id) => { void logToday(id) }} />
      )}

      {toast}
    </main>
  )
}
