"use client"

import { LoadingSkeleton } from "@/components/LoadingSkeleton"
import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useAuth } from "@/auth/useAuth"
import { Button } from "@/components/Button"
import { Card } from "@/components/Card"
import { ApiError } from "@/lib/api"
import { badgeKeys, getBadgeBook } from "@/lib/badges"
import { BadgeCollection } from "./badges/BadgeCollection"
import { LookBackTabs } from "./badges/LookBackTabs"
import { buildGroups } from "./badges/groups"
import { HabitFinishes } from "./badges/HabitFinishes"

/**
 * The Badges page (#253). Reads the badge book from GET /me/badges, which also
 * stores any badge earned since the last check (for example a habit that
 * expired overnight). See docs/badges-plan.md.
 */
export default function Badges() {
  const { user, signOut } = useAuth()
  const [searchInput, setSearchInput] = useState("")
  const [searchTerm, setSearchTerm] = useState("")
  const query = useQuery({
    queryKey: badgeKeys.book(user?.id ?? "signed-out"),
    queryFn: () => getBadgeBook(),
    enabled: Boolean(user),
    retry: false,
  })
  const groups = useMemo(() => (query.data ? buildGroups(query.data) : null), [query.data])
  const search = useQuery({
    queryKey: badgeKeys.search(user?.id ?? "signed-out", searchTerm),
    queryFn: () => getBadgeBook(searchTerm),
    enabled: Boolean(user && query.data && searchTerm),
    retry: false,
  })
  const matches = search.data ? buildGroups(search.data) : undefined
  const unauthorized = query.error instanceof ApiError && query.error.status === 401

  return (
    <main className="stack-lg">
      <header className="page-header stack-sm">
        <h1 className="text-h1">Badges</h1>
        <p className="text-body text-secondary">Everything you have earned by showing up for your habits.</p>
      </header>
      <LookBackTabs current="/badges" />

      {query.isError && (!query.data || unauthorized) && (
        <Card className="stack-md">
          <div role="alert" className="stack-sm">
            <h2 className="text-h3">{unauthorized ? "Sign in to see your badges" : "Couldn't load your badges"}</h2>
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

      {query.isPending && !query.isError && <LoadingSkeleton label="Loading your badges…" />}

      {groups && !unauthorized && (
        <>
          <form role="search" aria-label="Badge search" className="stack-sm" onSubmit={(event) => {
            event.preventDefault()
            const term = searchInput.trim()
            if (term && term === searchTerm) void search.refetch()
            setSearchTerm(term)
          }}>
            <div className="field">
              <label className="field__label" htmlFor="badge-search">Search badges</label>
              <input id="badge-search" className="input" type="search" maxLength={100}
                placeholder="Badge name or description" value={searchInput} onChange={(event) => {
                  setSearchInput(event.target.value)
                  if (!event.target.value.trim()) setSearchTerm("")
                }} />
            </div>
            <div className="badge-toolbar">
              <Button size="sm" type="submit">Search</Button>
              {(searchInput || searchTerm) && (
                <Button size="sm" variant="secondary" onClick={() => {
                  setSearchInput("")
                  setSearchTerm("")
                }}>Clear search</Button>
              )}
            </div>
          </form>
          {searchTerm && search.isFetching && <p role="status" className="text-body">Searching badges…</p>}
          {searchTerm && search.isError && <p role="alert" className="text-body">Couldn&apos;t search badges. Try again.</p>}
          <BadgeCollection groups={groups} matches={searchTerm ? matches : undefined} />
        </>
      )}
      {groups && !unauthorized && <HabitFinishes />}
    </main>
  )
}
