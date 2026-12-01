"use client"

import { useInfiniteQuery } from "@tanstack/react-query"
import Link from "next/link"
import { useAuth } from "@/auth/useAuth"
import { RequestFeedback } from "@/components/RequestFeedback"
import { Button } from "@/components/Button"
import { GardenShelves } from "./garden/GardenShelves"
import { Card } from "@/components/Card"
import { ApiError } from "@/lib/api"
import { habitKeys, listHabits } from "@/lib/habits"
import { useActivityLog } from "@/lib/useActivityLog"
import { useProfile } from "@/lib/useProfile"
import { listSharedHabits, sharedHabitKeys } from "@/lib/sharedHabits"

/** Shared saved-habit list for the Garden and the basic dashboard. */
export default function Garden({ title = "My Garden" }: { title?: string }) {
  const { user, signOut } = useAuth()
  const habits = useInfiniteQuery({
    queryKey: habitKeys.all(user?.id ?? "signed-out"),
    queryFn: ({ pageParam }) => listHabits(pageParam),
    initialPageParam: 0,
    getNextPageParam: (page) => {
      const next = page.offset + page.habits.length
      return page.habits.length > 0 && next < page.total ? next : undefined
    },
    enabled: Boolean(user),
    retry: false,
  })
  const profile = useProfile()
  const sharedHabits = useInfiniteQuery({
    queryKey: sharedHabitKeys.list(user?.id ?? "signed-out"),
    queryFn: ({ pageParam }) => listSharedHabits(pageParam),
    initialPageParam: 0,
    getNextPageParam: (page) => page.offset + page.limit < page.total ? page.offset + page.limit : undefined,
    enabled: Boolean(user), retry: false, refetchInterval: 60_000,
  })
  const { logToday, logOn, busy, toast } = useActivityLog()

  const error = habits.error ?? profile.error
  const unauthorized = error instanceof ApiError && error.status === 401
  const pending = habits.isPending || profile.isPending
  const rows = habits.data?.pages.flatMap((page) => page.habits) ?? []
  const sharedRows = (sharedHabits.data?.pages.flatMap((page) => page.habits) ?? [])
    .toSorted((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id))
  const sharedError = sharedHabits.error
  const sharedUnauthorized = sharedError instanceof ApiError && sharedError.status === 401
  const sharedUnavailable = sharedUnauthorized || (sharedError instanceof ApiError && sharedError.status === 403)
  const allEmpty = !error && !pending && !sharedHabits.isPending && !sharedHabits.hasNextPage && rows.length === 0 && sharedRows.length === 0
  // Shared habits only get a section once there is something to show: habits, or an error to retry.
  const showPersonal = !unauthorized && !pending && rows.length > 0
  const showShared = Boolean(sharedError) || sharedRows.length > 0 || Boolean(sharedHabits.hasNextPage)
  const today = profile.data?.today ?? ""
  // Until both lists have answered there is nothing to draw: shared habits would otherwise pop in after the page.
  const loading = pending || (Boolean(user) && rows.length === 0 && sharedHabits.isPending)

  function retry() {
    void habits.refetch()
    void profile.refetch()
  }

  return (
    <main className="stack-lg">
      <header className="page-header">
        <h1 className="text-h1">{title}</h1>
      </header>

      {error && (
        <Card className="stack-md">
          <div role="alert" className="stack-sm">
            <h2 className="text-h3">{unauthorized ? "Sign in to see your habits" : "Couldn't load your habits"}</h2>
            <p className="text-body text-secondary">
              {unauthorized ? "Your session has expired. Sign in again to continue." : "Check your connection and try again. Your saved habits are still there."}
            </p>
          </div>
          {unauthorized ? (
            <Button className="self-start" onClick={() => void signOut()}>Sign in again</Button>
          ) : (
            <Button className="self-start" variant="secondary" onClick={retry}
              disabled={habits.isFetching || profile.isFetching}>
              {habits.isFetching || profile.isFetching ? "Trying again…" : "Try again"}
            </Button>
          )}
        </Card>
      )}

      {!error && loading && (
        <section aria-label="Loading habits" aria-busy="true" className="stack-md">
          <p role="status" className="text-body text-secondary">Loading your habits…</p>
          <div aria-hidden="true" className="stack-md">
            {[0, 1, 2].map((key) => (
              <Card key={key} className="stack-sm">
                <div className="garden-placeholder garden-placeholder--name" />
                <div className="garden-placeholder garden-placeholder--goal" />
              </Card>
            ))}
          </div>
        </section>
      )}

      {user && (showPersonal || showShared) && (
        <GardenShelves showPersonal={showPersonal} habits={rows} userId={user.id} today={today} loggingDisabled={busy}
          onLogToday={(id) => { void logToday(id) }} onLogOn={logOn}
          habitsFooter={habits.hasNextPage && (
            <Button variant="secondary" className="self-start" onClick={() => void habits.fetchNextPage()}
              disabled={habits.isFetching}>
              {habits.isFetchingNextPage ? "Loading more…" : "Load more habits"}
            </Button>
          )}
          sharedHabits={showShared ? {
            habits: sharedUnavailable ? [] : sharedRows,
            meta: sharedHabits.hasNextPage ? undefined : `${sharedRows.length}`,
            footer: (sharedError || sharedHabits.hasNextPage) ? <>
              {sharedError && <Card className="stack-md">
                <div role="alert" className="stack-sm">
                  <h3 className="text-h3">{sharedUnauthorized ? "Sign in to see shared habits" : "Couldn't load shared habits"}</h3>
                  <p>{sharedUnauthorized ? "Your session has expired. Sign in again to continue." : "Check your connection and try again. Your saved habits are still there."}</p>
                </div>
                {sharedUnauthorized ? <Button className="self-start" onClick={() => void signOut()}>Sign in again</Button>
                  : <Button className="self-start" disabled={sharedHabits.isFetching} onClick={() => void sharedHabits.refetch()}>Try shared habits again</Button>}
              </Card>}
              {sharedHabits.hasNextPage && !sharedUnavailable && <Button className="self-start" variant="secondary"
                disabled={sharedHabits.isFetching} onClick={() => void sharedHabits.fetchNextPage()}>
                {sharedHabits.isFetchingNextPage ? "Loading more shared habits…" : "Load more shared habits"}
              </Button>}
            </> : undefined,
          } : undefined} />
      )}

      {allEmpty && (
        <Card className="stack-md">
          <h2 className="text-h2">No habits yet</h2>
          <p className="text-body text-secondary">Create your first habit to start your garden.</p>
          <Link href="/create" className="button button--primary button--md self-start">Create your first habit</Link>
        </Card>
      )}

      <RequestFeedback pending={habits.isFetchingNextPage || sharedHabits.isFetchingNextPage} label="Loading more habits…" />
      {toast}
    </main>
  )
}
