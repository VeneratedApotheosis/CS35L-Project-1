"use client"

import Link from "next/link"
import { useInfiniteQuery } from "@tanstack/react-query"
import { useAuth } from "@/auth/useAuth"
import { Button } from "@/components/Button"
import { ApiError } from "@/lib/api"
import { getHistory, historyKeys, HISTORY_PAGE_SIZE } from "@/lib/history"
import { HistoryRow } from "../history/HistoryRow"

const filter = { level: null, sort: "newest" } as const

/** Finishing levels belong to individual habits, separate from permanent achievement medals. */
export function HabitFinishes() {
  const { user, signOut } = useAuth()
  const query = useInfiniteQuery({
    queryKey: historyKeys.list(user?.id ?? "signed-out", filter),
    queryFn: ({ pageParam }) => getHistory(filter, pageParam),
    initialPageParam: 0,
    getNextPageParam: (page) => page.offset + page.habits.length < page.total ? page.offset + HISTORY_PAGE_SIZE : undefined,
    enabled: Boolean(user), retry: false,
  })
  const unauthorized = query.error instanceof ApiError && query.error.status === 401
  const habits = query.data?.pages.flatMap((page) => page.habits) ?? []
  return <section className="stack-md" aria-labelledby="habit-finishes-heading">
    <h2 id="habit-finishes-heading" className="text-h2">Habit finishes</h2>
    <p className="text-body-sm text-secondary">Your final results for personal and shared habits. Shared plants show the group&apos;s growth; each finishing level is your own.</p>
    {query.isPending && <p role="status">Loading habit finishes…</p>}
    {query.isError && <div role="alert" className="stack-sm">
      <p>{unauthorized ? "Sign in again to see your habit finishes." : "Couldn't load habit finishes. Your saved results are still there."}</p>
      <Button className="self-start" variant="secondary" disabled={query.isFetching}
        onClick={() => unauthorized ? void signOut() : void query.refetch()}>{unauthorized ? "Sign in again" : "Retry finishes"}</Button>
    </div>}
    {!unauthorized && habits.length > 0 && <ul className="history-list" aria-label="Habit finishes">
      {habits.map((habit) => <HistoryRow key={`${habit.shared ? "shared" : "personal"}:${habit.id}`} habit={habit} currentYear={new Date().getFullYear()} />)}
    </ul>}
    {!query.isPending && !query.isError && habits.length === 0 && <p>Keep growing. Your first finished habit will appear here.</p>}
    <Link className="habit-finishes__more" href="/history">View all habit history</Link>
  </section>
}
