// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { QueryProvider } from "@/lib/QueryProvider"
import type { HabitWithStats } from "@/lib/habits"
import Garden from "./Garden"
import CreateHabit from "./CreateHabit"
import DashboardPage from "@/app/(signed-in)/dashboard/page"

const auth = vi.hoisted(() => {
  vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api.test")
  return ({
  user: { id: "user-a", email: "a@example.test" } as { id: string; email: string } | null,
  signOut: vi.fn(),
  replace: vi.fn(),
  getSession: vi.fn(),
  })
})
vi.mock("@/auth/useAuth", () => ({ useAuth: () => auth }))
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: auth.replace, push: vi.fn() }) }))
vi.mock("@/lib/supabase", () => ({
  supabase: { auth: { getSession: auth.getSession } },
}))
// jsdom has no modal dialogs, so open and close them by hand.
HTMLDialogElement.prototype.showModal = function showModal() { this.setAttribute("open", "") }
HTMLDialogElement.prototype.close = function close() { this.removeAttribute("open") }
// The form's graphics are unrelated to fetching and saving habits.
vi.mock("@/pottedPlant/plants/plantTypes", () => {
  const plant = { id: "pothos", label: "Pothos", blurb: "", Preview: ({ seed, stage }: { seed: number; stage: number }) => <svg data-testid="plant-preview" data-seed={seed} data-stage={stage} /> }
  return { DEFAULT_PLANT_TYPE: "pothos", PLANT_TYPES: [plant], plantTypeById: () => plant }
})

const fetchMock = vi.fn()
const habit = (patch: Partial<HabitWithStats> = {}): HabitWithStats => ({
  id: "habit-1", owner_id: "user-a", name: "Read", description: null,
  plant_type: "pothos", target_count: 3, interval_count: 1,
  interval_unit: "week", num_periods: 4, start_date: "2000-01-01",
  created_at: "2026-11-06T12:00:00Z",
  stats: { state: "active", stage: 3, health: "slightly_wilted", overall_progress: 0.6,
    current_period: { number: 1, total: 4, start: "2026-11-06", end: "2026-11-13", count: 4, target: 3 } },
  ...patch,
})
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { "Content-Type": "application/json" },
})
const page = (habits: HabitWithStats[], total = habits.length, offset = 0) => ({ habits, total, limit: 50, offset })

const plantNamed = (name: string) => screen.findByRole("button", { name: new RegExp(`^${name},`) })

function respondWithHabits(response: () => Response | Promise<Response>) {
  fetchMock.mockImplementation((url: string) => {
    if (url.includes("/shared-habits?")) return Promise.resolve(json(page([])))
    return url.endsWith("/me")
      ? Promise.resolve(json({ id: auth.user?.id, timezone: "America/Los_Angeles" }))
      : Promise.resolve(response())
  })
}

beforeEach(() => {
  auth.user = { id: "user-a", email: "a@example.test" }
  auth.getSession.mockImplementation(async () => ({
    data: { session: auth.user ? { access_token: `token-${auth.user.id}` } : null },
  }))
  vi.stubGlobal("fetch", fetchMock)
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

describe("Garden", () => {
  it("shows loading until the response arrives, then the empty state with a create link", async () => {
    let resolve!: (response: Response) => void
    const response = new Promise<Response>((done) => { resolve = done })
    respondWithHabits(() => response)
    render(<QueryProvider><Garden /></QueryProvider>)
    expect(screen.getByRole("status").textContent).toContain("Loading your habits")
    expect(screen.queryByText("No habits yet")).toBeNull()
    resolve(json(page([])))
    await screen.findByText("No habits yet")
    expect(screen.getByRole("link", { name: "Create your first habit" }).getAttribute("href")).toBe("/create")
  })

  it("leaves the name tags off the shelf when they are turned off in Settings", async () => {
    localStorage.setItem("garden-name-tags", "off")
    respondWithHabits(() => json(page([habit()])))
    render(<QueryProvider><Garden /></QueryProvider>)
    await plantNamed("Read")
    expect(document.querySelector(".garden-nametag")).toBeNull()
    localStorage.removeItem("garden-name-tags")
  })

  it("shows every habit as a plant on a shelf, each with its own seed and stage, and a pot that adds a habit", async () => {
    respondWithHabits(() => json(page([
      habit(),
      habit({ id: "habit-2", name: "Walk", created_at: "2026-11-07T12:00:00Z", stats: { ...habit().stats, state: "not_started", stage: 1 } }),
    ])))
    render(<QueryProvider><Garden /></QueryProvider>)
    await plantNamed("Read")
    expect(screen.getByRole("button", { name: "Read, 4 of 3 this period, slightly wilted" })).toBeTruthy()
    // The name is on a tag under each plant, and the card with its details comes on hover.
    expect(Array.from(document.querySelectorAll(".garden-nametag")).map((tag) => tag.textContent)).toEqual(["Read", "Walk"])
    expect(document.querySelector(".garden-card")).toBeNull()
    const previews = screen.getAllByTestId("plant-preview")
    expect(previews.map((preview) => preview.getAttribute("data-stage"))).toEqual(["3", "1"])
    expect(previews[0].getAttribute("data-seed")).not.toBe(previews[1].getAttribute("data-seed"))
    expect(screen.getByRole("link", { name: "Add a habit" }).getAttribute("href")).toBe("/create")
    expect(fetchMock.mock.calls.find(([url]) => url.includes("/habits"))?.[1].headers.Authorization).toBe("Bearer token-user-a")
  })

  it("shows an error and retries the request successfully", async () => {
    let failed = true
    respondWithHabits(() => failed
      ? Promise.reject(new TypeError("offline"))
      : json(page([habit()])))
    render(<QueryProvider><Garden /></QueryProvider>)
    expect((await screen.findByRole("alert")).textContent).toContain("Couldn't load your habits")
    expect(screen.queryByText("No habits yet")).toBeNull()
    failed = false
    fireEvent.click(screen.getByRole("button", { name: "Try again" }))
    await plantNamed("Read")
    expect(screen.queryByRole("alert")).toBeNull()
  })

  it("keeps existing habits visible when loading the next page fails", async () => {
    respondWithHabits(() => json(page([habit()], 2)))
    const view = render(<QueryProvider><Garden /></QueryProvider>)
    await plantNamed("Read")
    respondWithHabits(() => Promise.reject(new TypeError("offline")))
    fireEvent.click(screen.getByRole("button", { name: "Load more habits" }))
    await screen.findByRole("alert")
    expect(screen.getByRole("button", { name: /^Read,/ })).toBeTruthy()
    view.unmount()
  })

  it("loads more habits from the next offset", async () => {
    respondWithHabits(() => json(page([habit()], 2)))
    render(<QueryProvider><Garden /></QueryProvider>)
    await plantNamed("Read")
    respondWithHabits(() => json(page([habit({ id: "older", name: "Walk" })], 2, 1)))
    fireEvent.click(screen.getByRole("button", { name: "Load more habits" }))
    await plantNamed("Walk")
    expect(screen.getByRole("button", { name: /^Read,/ })).toBeTruthy()
    expect(fetchMock.mock.calls.some(([url]) => url.endsWith("offset=1"))).toBe(true)
    expect(screen.queryByRole("button", { name: "Load more habits" })).toBeNull()
  })

  it("discards the old account's habits on account change and does not fetch signed out", async () => {
    respondWithHabits(() => json(page([habit()])))
    const view = render(<QueryProvider><Garden /></QueryProvider>)
    await plantNamed("Read")
    auth.user = { id: "user-b", email: "b@example.test" }
    respondWithHabits(() => json(page([])))
    view.rerender(<QueryProvider><Garden /></QueryProvider>)
    expect(screen.queryByRole("button", { name: /^Read,/ })).toBeNull()
    await screen.findByText("No habits yet")
    fetchMock.mockClear()
    auth.user = null
    view.rerender(<QueryProvider><Garden /></QueryProvider>)
    await waitFor(() => expect(fetchMock).not.toHaveBeenCalled())
  })

  it("goes to the Garden after saving and refreshes its cached habits", async () => {
    let saved = false
    fetchMock.mockImplementation(async (url: string, init: RequestInit) => {
      if (url.endsWith("/me")) return json({ id: auth.user?.id, timezone: "UTC" })
      if (init.method === "POST") { saved = true; return json(habit({ name: "Practice" }), 201) }
      if (url.endsWith("/dashboard")) return json({
        active_count: saved ? 1 : 0, overall_consistency: null, best_streak: null,
        habits: saved ? [{ id: "habit-1", name: "Practice", state: "active", streak: 0 }] : [],
        needs_attention: [],
        finished: [],
      })
      return json(page(saved ? [habit({ name: "Practice" })] : []))
    })
    const view = render(<QueryProvider><DashboardPage /></QueryProvider>)
    await screen.findByText("No active habits yet")
    view.rerender(<QueryProvider><CreateHabit /></QueryProvider>)
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Practice" } })
    fireEvent.change(screen.getByLabelText("Number of periods"), { target: { value: "4" } })
    fireEvent.click(screen.getByRole("button", { name: "Review habit" }))
    fireEvent.click(screen.getByRole("button", { name: "Create habit" }))
    await waitFor(() => expect(auth.replace).toHaveBeenCalledWith("/"))
    view.rerender(<QueryProvider><DashboardPage /></QueryProvider>)
    expect(screen.getByRole("heading", { name: "Dashboard" })).toBeTruthy()
    await screen.findByRole("link", { name: "Practice" })
  })

  it("stays on the creation form and shows an error when saving fails", async () => {
    respondWithHabits(jsonResponseError)
    render(<QueryProvider><CreateHabit /></QueryProvider>)
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Practice" } })
    fireEvent.change(screen.getByLabelText("Number of periods"), { target: { value: "4" } })
    fireEvent.click(screen.getByRole("button", { name: "Review habit" }))
    fireEvent.click(screen.getByRole("button", { name: "Create habit" }))
    expect((await screen.findByRole("alert")).textContent).toContain("Could not create habit")
    expect(auth.replace).not.toHaveBeenCalled()
    expect((screen.getByLabelText("Name") as HTMLInputElement).value).toBe("Practice")
  })
})

function jsonResponseError() {
  return json({ error: { code: "internal_error", message: "Could not create habit" } }, 500)
}

it("logs today's profile date from the panel and undoes only that log", async () => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date("2026-11-07T02:00:00Z"))
  fetchMock.mockImplementation((url: string, init?: RequestInit) => {
    if (url.includes("/shared-habits?")) return Promise.resolve(json(page([])))
    if (url.endsWith("/me")) return Promise.resolve(json({ id: "user-a", timezone: "America/Los_Angeles" }))
    if (init?.method === "POST") return Promise.resolve(json({ log: { id: "new-log", habit_id: "habit-1", occurred_on: "2026-11-06" }, stats: habit().stats }))
    if (init?.method === "DELETE") return Promise.resolve(json({ stats: habit().stats }))
    return Promise.resolve(json(page([habit()])))
  })
  render(<QueryProvider><Garden /></QueryProvider>)
  await plantNamed("Read")
  fireEvent.click(await plantNamed("Read"), { detail: 1 })
  fireEvent.click(within(screen.getByRole("dialog", { name: "Read" })).getByRole("button", { name: "Log today" }))
  await screen.findByText("Activity logged for today.")
  const post = fetchMock.mock.calls.find(([, init]) => init?.method === "POST")
  expect(post?.[0]).toContain("/habits/habit-1/logs")
  expect(JSON.parse(post?.[1].body)).toEqual({ occurred_on: "2026-11-06" })
  fireEvent.click(screen.getByRole("button", { name: "Undo" }))
  await screen.findByText("Activity removed.")
  expect(fetchMock.mock.calls.find(([, init]) => init?.method === "DELETE")?.[0]).toContain("/habits/habit-1/logs/new-log")
})

it("keeps hold-to-log feedback visible while saving and prevents a second submission", async () => {
  let finish!: (response: Response) => void
  const pending = new Promise<Response>((resolve) => { finish = resolve })
  fetchMock.mockImplementation((url: string, init?: RequestInit) => {
    if (url.includes("/shared-habits?")) return Promise.resolve(json(page([])))
    if (url.endsWith("/me")) return Promise.resolve(json({ id: "user-a", timezone: "UTC" }))
    if (init?.method === "POST") return pending
    return Promise.resolve(json(page([habit()])))
  })
  render(<QueryProvider><Garden /></QueryProvider>)
  const plant = await plantNamed("Read")
  vi.useFakeTimers()
  fireEvent.pointerDown(plant, { button: 0, isPrimary: true, clientX: 10, clientY: 10 })
  await act(async () => { vi.advanceTimersByTime(600); await Promise.resolve() })
  const status = screen.getByText("Saving your activity…").closest('[role="status"]')!
  expect(status.closest("#toast-stack")).toBeTruthy()
  expect(status.closest(".toast")?.querySelector(".toast__spinner")).toBeTruthy()
  expect(screen.queryByText("Activity logged for today.")).toBeNull()
  fireEvent.pointerDown(plant, { button: 0, isPrimary: true, clientX: 10, clientY: 10 })
  await act(async () => { vi.advanceTimersByTime(5000); await Promise.resolve() })
  expect(status.textContent).toContain("taking longer than usual")
  expect(screen.getAllByText(/Saving your activity/)).toHaveLength(1)
  expect(screen.queryByRole("button", { name: "Dismiss notification" })).toBeNull()
  act(() => vi.advanceTimersByTime(30_000))
  expect(screen.getByText(/Saving your activity/)).toBeTruthy()
  expect(fetchMock.mock.calls.filter(([, init]) => init?.method === "POST")).toHaveLength(1)
  await act(async () => { finish(json({ log: { id: "new-log", habit_id: "habit-1", occurred_on: "2026-11-06" }, stats: habit().stats })); await pending })
  expect(screen.queryByText("Saving your activity…")).toBeNull()
  expect(screen.getByText("Activity logged for today.")).toBeTruthy()
  expect(screen.getByRole("button", { name: "Undo" })).toBeTruthy()
})

it("replaces the pending toast with the existing error and Retry on failure", async () => {
  let finish!: (response: Response) => void
  const pending = new Promise<Response>((resolve) => { finish = resolve })
  fetchMock.mockImplementation((url: string, init?: RequestInit) => {
    if (url.includes("/shared-habits?")) return Promise.resolve(json(page([])))
    if (url.endsWith("/me")) return Promise.resolve(json({ id: "user-a", timezone: "UTC" }))
    if (init?.method === "POST") return pending
    return Promise.resolve(json(page([habit()])))
  })
  render(<QueryProvider><Garden /></QueryProvider>)
  fireEvent.click(await plantNamed("Read"), { detail: 1 })
  fireEvent.click(within(screen.getByRole("dialog", { name: "Read" })).getByRole("button", { name: "Log today" }))
  await screen.findByText("Saving your activity…")
  await act(async () => { finish(json({ message: "Unavailable" }, 500)); await pending })
  expect(screen.queryByText(/Saving your activity/)).toBeNull()
  expect(screen.getByRole("alert").textContent).toContain("Couldn't log activity")
  expect(screen.getByRole("button", { name: "Retry" })).toBeTruthy()
  expect(screen.queryByRole("button", { name: "Undo" })).toBeNull()
})

it("shows a failed log without offering Undo", async () => {
  fetchMock.mockImplementation((url: string, init?: RequestInit) => {
    if (url.includes("/shared-habits?")) return Promise.resolve(json(page([])))
    if (url.endsWith("/me")) return Promise.resolve(json({ id: "user-a", timezone: "America/Los_Angeles" }))
    if (init?.method === "POST") return Promise.resolve(json({ message: "Unavailable" }, 500))
    return Promise.resolve(json(page([habit()])))
  })
  render(<QueryProvider><Garden /></QueryProvider>)
  await plantNamed("Read")
  fireEvent.click(await plantNamed("Read"), { detail: 1 })
  fireEvent.click(within(screen.getByRole("dialog", { name: "Read" })).getByRole("button", { name: "Log today" }))
  expect((await screen.findByRole("alert")).textContent).toContain("Couldn't log activity")
  expect(screen.queryByRole("button", { name: "Undo" })).toBeNull()
})

it("logs another day from the panel and offers Undo for that log", async () => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date("2026-11-12T20:00:00Z"))
  fetchMock.mockImplementation((url: string, init?: RequestInit) => {
    if (url.includes("/shared-habits?")) return Promise.resolve(json(page([])))
    if (url.endsWith("/me")) return Promise.resolve(json({ id: "user-a", timezone: "America/Los_Angeles" }))
    if (init?.method === "POST") return Promise.resolve(json({ log: { id: "new-log", habit_id: "habit-1", occurred_on: "2026-11-11" }, stats: habit().stats }))
    return Promise.resolve(json(page([habit()])))
  })
  render(<QueryProvider><Garden /></QueryProvider>)
  fireEvent.click(await plantNamed("Read"), { detail: 1 })
  fireEvent.click(within(screen.getByRole("dialog", { name: "Read" })).getByRole("button", { name: "Choose date" }))
  const dialog = await screen.findByRole("dialog", { name: "Log another day" })
  fireEvent.click(dialog.querySelector('[data-day="2026-11-11"] button')!)
  fireEvent.submit(within(dialog).getByLabelText("Day").closest("form")!)
  await screen.findByText(/Activity logged for .*11/)
  const post = fetchMock.mock.calls.find(([, init]) => init?.method === "POST")
  expect(JSON.parse(post?.[1].body)).toEqual({ occurred_on: "2026-11-11" })
  expect(screen.getByRole("button", { name: "Undo" })).toBeTruthy()
})
