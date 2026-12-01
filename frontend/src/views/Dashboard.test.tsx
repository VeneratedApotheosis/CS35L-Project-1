// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { QueryProvider } from "@/lib/QueryProvider"
import type { DashboardHabit, DashboardSummary, FinishedHabit } from "@/lib/dashboard"
import { dateInTimezone } from "@/lib/profile"
import { activityWeeks } from "./dashboard/ActivityChart"
import DashboardPage from "@/app/(signed-in)/dashboard/page"

const auth = vi.hoisted(() => {
  vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api.test")
  return {
    user: { id: "user-a" } as { id: string } | null,
    signOut: vi.fn(),
    getSession: vi.fn(),
  }
})
vi.mock("@/auth/useAuth", () => ({ useAuth: () => auth }))
vi.mock("@/lib/supabase", () => ({ supabase: { auth: { getSession: auth.getSession } } }))

const fetchMock = vi.fn()
/** An active habit with every field GET /dashboard sends. */
const row = (patch: Partial<DashboardHabit> & Pick<DashboardHabit, "id" | "name">): DashboardHabit => ({
  plant_type: "pothos", state: "active", streak: 0, consistency: 1, health: "healthy", stage: 2,
  period: { count: 0, target: 3, end: "2099-01-05" }, ...patch,
})
const empty: DashboardSummary = { active_count: 0, overall_consistency: null, best_streak: null, habits: [], needs_attention: [], finished: [] }
const summary: DashboardSummary = {
  active_count: 3, overall_consistency: 0.625,
  best_streak: { id: "read", name: "Read", streak: 4 },
  habits: [
    row({ id: "read", name: "Read", streak: 4 }),
    row({ id: "walk", name: "Walk", streak: 1 }),
    row({ id: "study", name: "Study", state: "not_started" }),
  ],
  needs_attention: [],
  finished: [],
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { "Content-Type": "application/json" },
})

const metric = (label: string) => screen.getByText(label).parentElement!
const finishedHabit = (patch: Partial<FinishedHabit> = {}): FinishedHabit => ({
  id: "finished-read", name: "Finished reading", end_date: "2026-11-01",
  progress: 1, consistency: 1, badge: "gold", ...patch,
})

beforeEach(() => {
  auth.user = { id: "user-a" }
  auth.getSession.mockImplementation(async () => ({
    data: { session: auth.user ? { access_token: `token-${auth.user.id}` } : null },
  }))
  // The profile (for today) answers on its own, so fetchMock sees the Dashboard and log requests.
  vi.stubGlobal("fetch", (url: string, init: RequestInit) => url.endsWith("/me")
    ? Promise.resolve(json({ id: auth.user?.id, timezone: "UTC" }))
    : fetchMock(url, init))
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

describe("Dashboard issue #213", () => {
  it("shows the backend's count, percentage and per-habit streaks, highlighting its chosen best", async () => {
    fetchMock.mockResolvedValue(json(summary))
    render(<QueryProvider><DashboardPage /></QueryProvider>)
    await screen.findByText("62.5%")
    expect(within(metric("Active habits")).getByText("3")).toBeTruthy()
    expect(within(metric("Best current streak")).getByText("4 periods")).toBeTruthy()
    const rows = within(screen.getByRole("region", { name: "Current streaks" })).getAllByRole("listitem")
    expect(rows).toHaveLength(3)
    expect(rows[0].classList.contains("dashboard-habit--best")).toBe(true)
    expect(within(rows[0]).getByText("Best streak")).toBeTruthy()
    expect(within(rows[1]).getByText("1 period")).toBeTruthy()
    expect(within(rows[2]).getByText("0 periods")).toBeTruthy()
    expect(within(rows[2]).getByText("Not started yet")).toBeTruthy()
    expect(within(rows[0]).getByRole("link", { name: "Read" }).getAttribute("href")).toBe("/habit?id=read")
    expect(fetchMock.mock.calls[0][0]).toBe("http://api.test/dashboard")
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer token-user-a")
  })

  it("shows a dash before a completed period and a friendly empty state", async () => {
    fetchMock.mockResolvedValue(json(empty))
    render(<QueryProvider><DashboardPage /></QueryProvider>)
    await screen.findByText("No active habits yet")
    expect(within(metric("Active habits")).getByText("0")).toBeTruthy()
    expect(within(metric("Overall consistency")).getByText("—")).toBeTruthy()
    expect(screen.queryByText("Available after your first completed period.")).toBeNull()
    expect(screen.getByRole("link", { name: "Create a habit" }).getAttribute("href")).toBe("/create")
    expect(screen.queryByRole("list")).toBeNull()
  })

  it("shows actual zero consistency as 0%, not a missing value", async () => {
    fetchMock.mockResolvedValue(json({ ...summary, overall_consistency: 0, best_streak: null,
      habits: summary.habits.map((habit) => ({ ...habit, streak: 0 })) }))
    render(<QueryProvider><DashboardPage /></QueryProvider>)
    await screen.findByText("0%")
    expect(within(metric("Best current streak")).getByText("—")).toBeTruthy()
    expect(screen.queryByText("Best streak")).toBeNull()
  })

  it("uses the backend's tie choice instead of highlighting every tied habit", async () => {
    fetchMock.mockResolvedValue(json({ ...summary,
      habits: summary.habits.map((habit) => ({ ...habit, streak: 4 })) }))
    render(<QueryProvider><DashboardPage /></QueryProvider>)
    await screen.findByRole("region", { name: "Current streaks" })
    expect(screen.getAllByText("Best streak")).toHaveLength(1)
    expect(within(metric("Best current streak")).getByRole("link").textContent).toBe("Read")
  })

  it("shows loading without inventing zero stats before the response arrives", async () => {
    let resolve!: (response: Response) => void
    fetchMock.mockImplementation(() => new Promise<Response>((done) => { resolve = done }))
    render(<QueryProvider><DashboardPage /></QueryProvider>)
    expect(screen.getByRole("status").textContent).toBe("Loading your dashboard…")
    expect(screen.queryByText("Active habits")).toBeNull()
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled())
    resolve(json(empty))
    await screen.findByText("No active habits yet")
  })

  it("shows an error and recovers when Try again succeeds", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("offline"))
    render(<QueryProvider><DashboardPage /></QueryProvider>)
    expect((await screen.findByRole("alert")).textContent).toContain("Couldn't load your dashboard")
    expect(screen.queryByText("No active habits yet")).toBeNull()
    fetchMock.mockResolvedValue(json(summary))
    fireEvent.click(screen.getByRole("button", { name: "Try again" }))
    await screen.findByText("62.5%")
    expect(screen.queryByRole("alert")).toBeNull()
  })

  it("clears the previous account's summary on account change", async () => {
    fetchMock.mockResolvedValue(json(summary))
    const view = render(<QueryProvider><DashboardPage /></QueryProvider>)
    await screen.findByText("62.5%")
    auth.user = { id: "user-b" }
    fetchMock.mockResolvedValue(json(empty))
    view.rerender(<QueryProvider><DashboardPage /></QueryProvider>)
    expect(screen.queryByText("62.5%")).toBeNull()
    expect(screen.queryAllByRole("link", { name: "Read" })).toHaveLength(0)
    await screen.findByText("No active habits yet")
    expect(fetchMock.mock.calls.at(-1)?.[1].headers.Authorization).toBe("Bearer token-user-b")
  })

  it("requests sign-in again when the backend rejects the session", async () => {
    fetchMock.mockResolvedValue(json({ error: { code: "unauthorized", message: "Invalid token" } }, 401))
    render(<QueryProvider><DashboardPage /></QueryProvider>)
    await screen.findByRole("alert")
    fireEvent.click(screen.getByRole("button", { name: "Sign in again" }))
    expect(auth.signOut).toHaveBeenCalledOnce()
    expect(screen.queryByText("Active habits")).toBeNull()
  })
})

describe("Dashboard issue #214", () => {
  it("shows the backend's wilted and slightly wilted habits with detail links, excluding healthy habits", async () => {
    fetchMock.mockResolvedValue(json({ ...summary, needs_attention: [
      row({ id: "walk", name: "Walk", health: "wilted" }),
      row({ id: "study", name: "Study", health: "slightly_wilted" }),
    ] }))
    render(<QueryProvider><DashboardPage /></QueryProvider>)
    const attention = await screen.findByRole("region", { name: "A little attention" })
    const links = within(attention).getAllByRole("link")
    expect(links.map((link) => link.textContent)).toEqual(["Walk", "Study"])
    expect(links.map((link) => link.getAttribute("href"))).toEqual(["/habit?id=walk", "/habit?id=study"])
    expect(within(attention).getByText("Wilted")).toBeTruthy()
    expect(within(attention).getByText("Slightly wilted")).toBeTruthy()
    expect(within(attention).queryByRole("link", { name: "Read" })).toBeNull()
    expect(within(attention).queryByText(/Nothing needs extra attention/)).toBeNull()
  })

  it("shows an encouraging message when the backend attention list is empty", async () => {
    fetchMock.mockResolvedValue(json(summary))
    render(<QueryProvider><DashboardPage /></QueryProvider>)
    const attention = await screen.findByRole("region", { name: "A little attention" })
    expect(within(attention).getByText("Nothing needs extra attention right now. Keep growing at your own pace.")).toBeTruthy()
    expect(within(attention).queryByRole("list")).toBeNull()
  })

  it("does not invent an empty attention state while loading or when the request fails", async () => {
    let reject!: (error: Error) => void
    fetchMock.mockImplementation(() => new Promise((_resolve, fail) => { reject = fail }))
    render(<QueryProvider><DashboardPage /></QueryProvider>)
    expect(screen.queryByText(/Nothing needs extra attention/)).toBeNull()
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled())
    reject(new TypeError("offline"))
    await screen.findByRole("alert")
    expect(screen.queryByRole("region", { name: "A little attention" })).toBeNull()
  })
})

describe("Dashboard issue #215", () => {
  it.each([
    ["gold", 1, 0.8, "Gold badge", "100%", "80%"],
    ["silver", 1, 0.5, "Silver badge", "100%", "50%"],
    ["bronze", 0.6, 0.25, "Bronze badge", "60%", "25%"],
    ["none", 0.5996153846, 0, "No badge", "59.96%", "0%"],
  ] as const)("shows the backend's %s result with final progress and consistency", async (badge, progress, consistency, label, progressText, consistencyText) => {
    fetchMock.mockResolvedValue(json({ ...empty, finished: [finishedHabit({ badge, progress, consistency })] }))
    render(<QueryProvider><DashboardPage /></QueryProvider>)
    const history = await screen.findByRole("region", { name: "Recently finished" })
    const row = within(history).getByRole("listitem")
    expect(within(row).getByText(label)).toBeTruthy()
    expect(within(within(row).getByText("Final progress").parentElement!).getByText(progressText)).toBeTruthy()
    expect(within(within(row).getByText("Final consistency").parentElement!).getByText(consistencyText)).toBeTruthy()
    expect(within(row).getByRole("link", { name: "Finished reading" }).getAttribute("href")).toBe("/habit?id=finished-read")
    expect(row.querySelector("time")?.getAttribute("datetime")).toBe("2026-11-01")
    expect(screen.queryByRole("region", { name: "Current streaks" })).toBeNull()
    expect(screen.getByRole("heading", { name: "No active habits" })).toBeTruthy()
  })

  it("distinguishes no-badge results with explicit text and a separate visual treatment", async () => {
    fetchMock.mockResolvedValue(json({ ...empty, finished: [
      finishedHabit({ id: "awarded", name: "Awarded", badge: "bronze", progress: 0.6 }),
      finishedHabit({ id: "no-badge", name: "Another try", badge: "none", progress: 0.2 }),
    ] }))
    render(<QueryProvider><DashboardPage /></QueryProvider>)
    const history = await screen.findByRole("region", { name: "Recently finished" })
    const rows = within(history).getAllByRole("listitem")
    expect(rows[0].classList.contains("dashboard-result--awarded")).toBe(true)
    expect(rows[1].classList.contains("dashboard-result--no-badge")).toBe(true)
    expect(within(rows[1]).getByText("No badge")).toBeTruthy()
    expect(within(rows[1]).getByText(/Ended below 60%/)).toBeTruthy()
    expect(within(rows[0]).queryByText(/Ended below 60%/)).toBeNull()
    // Preserve the backend's order rather than regrouping or recalculating results.
    expect(within(within(history).getByRole("list")).getAllByRole("link").map((link) => link.textContent)).toEqual(["Awarded", "Another try"])
  })

  it("shows encouragement when there are no expired habits", async () => {
    fetchMock.mockResolvedValue(json(summary))
    render(<QueryProvider><DashboardPage /></QueryProvider>)
    const history = await screen.findByRole("region", { name: "Recently finished" })
    expect(within(history).getByText(/No finished habits yet/)).toBeTruthy()
    expect(within(history).queryByRole("list")).toBeNull()
    expect(within(history).queryByRole("link", { name: "Read" })).toBeNull()
  })

  it("keeps an unavailable final value distinct from a real zero", async () => {
    fetchMock.mockResolvedValue(json({ ...empty, finished: [finishedHabit({ progress: 0, consistency: null, badge: "none" })] }))
    render(<QueryProvider><DashboardPage /></QueryProvider>)
    const history = await screen.findByRole("region", { name: "Recently finished" })
    expect(within(history).getByText("0%")).toBeTruthy()
    expect(within(history).getByText("—")).toBeTruthy()
  })

  it("clears finished results when switching accounts", async () => {
    fetchMock.mockResolvedValue(json({ ...empty, finished: [finishedHabit()] }))
    const view = render(<QueryProvider><DashboardPage /></QueryProvider>)
    await screen.findByRole("link", { name: "Finished reading" })
    auth.user = { id: "user-b" }
    fetchMock.mockResolvedValue(json(empty))
    view.rerender(<QueryProvider><DashboardPage /></QueryProvider>)
    expect(screen.queryByRole("link", { name: "Finished reading" })).toBeNull()
    await screen.findByText(/No finished habits yet/)
  })
})

describe("Dashboard redesign #414", () => {
  const today = dateInTimezone("UTC")

  it("lists started habits still short of this period's goal, ending soonest first", async () => {
    fetchMock.mockResolvedValue(json({ ...summary, habits: [
      row({ id: "later", name: "Later", period: { count: 0, target: 2, end: "2099-02-01" } }),
      row({ id: "met", name: "Met", period: { count: 3, target: 3, end: "2099-01-01" } }),
      row({ id: "soon", name: "Soon", period: { count: 1, target: 3, end: "2099-01-01" } }),
      row({ id: "waiting", name: "Waiting", state: "not_started" }),
    ] }))
    render(<QueryProvider><DashboardPage /></QueryProvider>)
    const period = await screen.findByRole("region", { name: "This period" })
    const rows = within(period).getAllByRole("listitem")
    expect(rows.map((item) => within(item).getAllByRole("link")[0].textContent)).toEqual(["Soon", "Later"])
    expect(within(rows[0]).getByRole("progressbar", { name: "Soon this period" }).getAttribute("aria-valuetext")).toBe("1 of 3 activities")
    expect(within(rows[0]).getByRole("button", { name: "Log today: Soon" })).toBeTruthy()
  })

  it("says so when every goal this period is met, and has no section without a started habit", async () => {
    fetchMock.mockResolvedValue(json({ ...summary, habits: [row({ id: "met", name: "Met", period: { count: 3, target: 3, end: "2099-01-01" } })] }))
    const view = render(<QueryProvider><DashboardPage /></QueryProvider>)
    const period = await screen.findByRole("region", { name: "This period" })
    expect(within(period).getByText("Every goal this period is met. Nice work.")).toBeTruthy()
    view.unmount()
    fetchMock.mockResolvedValue(json({ ...summary, habits: [row({ id: "waiting", name: "Waiting", state: "not_started" })] }))
    render(<QueryProvider><DashboardPage /></QueryProvider>)
    await screen.findByRole("region", { name: "Current streaks" })
    expect(screen.queryByRole("region", { name: "This period" })).toBeNull()
  })

  it("logs today in the profile's timezone, then refreshes and offers Undo", async () => {
    fetchMock.mockImplementation((url: string, init: RequestInit) => {
      if (url.endsWith("/habits/walk/logs") && init.method === "POST") {
        return Promise.resolve(json({ log: { id: "log-1", habit_id: "walk", occurred_on: today }, stats: {} }, 201))
      }
      if (url.endsWith("/habits/walk/logs/log-1") && init.method === "DELETE") return Promise.resolve(json({ stats: {} }))
      return Promise.resolve(json(summary))
    })
    render(<QueryProvider><DashboardPage /></QueryProvider>)
    const button = await screen.findByRole("button", { name: "Log today: Walk" })
    await vi.waitFor(() => expect((button as HTMLButtonElement).disabled).toBe(false))
    fireEvent.click(button)
    await screen.findByText("Activity logged for today.")
    const post = fetchMock.mock.calls.find(([url, init]) => url.endsWith("/habits/walk/logs") && init.method === "POST")!
    expect(JSON.parse(post[1].body)).toEqual({ occurred_on: today })
    await vi.waitFor(() => expect(fetchMock.mock.calls.filter(([url]) => url.endsWith("/dashboard")).length).toBeGreaterThan(1))
    fireEvent.click(screen.getByRole("button", { name: "Undo" }))
    await screen.findByText("Activity removed.")
  })

  it("draws each habit that needs attention as its own plant, with the health in text", async () => {
    fetchMock.mockResolvedValue(json({ ...summary, needs_attention: [row({ id: "walk", name: "Walk", health: "wilted", plant_type: "pilea" })] }))
    render(<QueryProvider><DashboardPage /></QueryProvider>)
    const attention = await screen.findByRole("region", { name: "A little attention" })
    const plant = attention.querySelector(".dashboard-plant")!
    expect(plant.getAttribute("aria-hidden")).toBe("true")
    expect(plant.getAttribute("data-health")).toBe("wilted")
    expect(plant.querySelector("svg")).toBeTruthy()
    expect(within(attention).getByText("Wilted")).toBeTruthy()
  })

  it("shows the top 6 streaks and links to the Garden for the rest", async () => {
    const habits = Array.from({ length: 7 }, (_, index) => row({ id: `h${index}`, name: `Habit ${index}`, streak: 7 - index }))
    fetchMock.mockResolvedValue(json({ ...summary, habits, best_streak: { id: "h0", name: "Habit 0", streak: 7 } }))
    render(<QueryProvider><DashboardPage /></QueryProvider>)
    const streaks = await screen.findByRole("region", { name: "Current streaks" })
    expect(within(streaks).getAllByRole("listitem")).toHaveLength(6)
    expect(within(streaks).getByRole("link", { name: "See all 7 in your Garden" }).getAttribute("href")).toBe("/")
  })

  it("shows the last 3 finished habits with their plant and medal, and links to History", async () => {
    const finished = ["gold", "silver", "none", "bronze"].map((badge, index) =>
      finishedHabit({ id: `f${index}`, name: `Finished ${index}`, badge: badge as FinishedHabit["badge"], plant_type: "pothos", stage: 4 }))
    fetchMock.mockResolvedValue(json({ ...summary, finished }))
    render(<QueryProvider><DashboardPage /></QueryProvider>)
    const history = await screen.findByRole("region", { name: "Recently finished" })
    const rows = within(history).getAllByRole("listitem")
    expect(rows).toHaveLength(3)
    expect(rows.map((item) => item.querySelector("svg.medal-icon")?.getAttribute("data-tier"))).toEqual(["gold", "silver", "none"])
    expect(rows.every((item) => item.querySelector(".dashboard-plant--tall svg"))).toBe(true)
    // The badge is said for screen readers only.
    expect(within(rows[0]).getByText("Gold badge").classList.contains("sr-only")).toBe(true)
    expect(within(history).getByRole("link", { name: "See all in History" }).getAttribute("href")).toBe("/history")
  })
})

describe("Dashboard hero and activity chart", () => {
  it("lists each started habit's progress this period beside the ring, least done first, in a box that scrolls", async () => {
    fetchMock.mockResolvedValue(json({ ...summary, habits: [
      row({ id: "a", name: "Alpha", period: { count: 3, target: 3, end: "2099-01-01" } }),
      row({ id: "b", name: "Beta", period: { count: 1, target: 4, end: "2099-01-01" } }),
      row({ id: "c", name: "Gamma", period: { count: 1, target: 2, end: "2099-01-01" } }),
      row({ id: "d", name: "Delta", state: "not_started" }),
    ] }))
    render(<QueryProvider><DashboardPage /></QueryProvider>)
    const box = await screen.findByRole("region", { name: "Each habit this period" })
    expect(box.getAttribute("tabindex")).toBe("0")
    const rows = within(box).getAllByRole("listitem")
    expect(rows.map((item) => item.textContent)).toEqual(["Beta1/4", "Gamma1/2", "Alpha3/3, goal met"])
    // One pill per log in the goal, filled for the logs done.
    expect(rows[0].querySelectorAll(".dashboard-goal__pills > span")).toHaveLength(4)
    expect(rows[0].querySelectorAll(".dashboard-goal__pills > .is-done")).toHaveLength(1)
  })

  it("has the garden's health at the top and overall consistency in the 4-week card", async () => {
    fetchMock.mockResolvedValue(json(summary))
    render(<QueryProvider><DashboardPage /></QueryProvider>)
    const chart = await screen.findByRole("region", { name: "Last 4 weeks" })
    expect(within(chart).queryByRole("list", { name: "Garden health" })).toBeNull()
    expect(screen.getByRole("list", { name: "Garden health" })).toBeTruthy()
    expect(within(chart).getByText("Overall consistency")).toBeTruthy()
    expect(within(chart).getByText("62.5%")).toBeTruthy()
    expect(screen.queryByRole("img", { name: /^Overall consistency/ })).toBeNull()
  })

  it("rings the goals met this period and says the logs toward them", async () => {
    fetchMock.mockResolvedValue(json({ ...summary, habits: [
      row({ id: "a", name: "Alpha", period: { count: 4, target: 3, end: "2099-01-01" } }),
      row({ id: "b", name: "Beta", period: { count: 1, target: 2, end: "2099-01-01" } }),
      row({ id: "c", name: "Gamma", state: "not_started" }),
    ] }))
    render(<QueryProvider><DashboardPage /></QueryProvider>)
    expect(await screen.findByRole("img", { name: "Goals met this period: 1/2" })).toBeTruthy()
    // Logs past a target do not count twice: 3 of 3, then 1 of 2.
    expect(screen.getByText("4 of 5 logs done")).toBeTruthy()
  })

  it("splits the garden's health and says each count", async () => {
    fetchMock.mockResolvedValue(json({ ...summary, habits: [
      row({ id: "a", name: "Alpha" }),
      row({ id: "b", name: "Beta", health: "wilted" }),
      row({ id: "c", name: "Gamma", health: "slightly_wilted" }),
      row({ id: "d", name: "Delta" }),
    ] }))
    render(<QueryProvider><DashboardPage /></QueryProvider>)
    const legend = await screen.findByRole("list", { name: "Garden health" })
    expect(within(legend).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["2 healthy", "1 slightly wilted", "1 wilted"])
  })

  it("draws the last four weeks as a calendar with each day's logs in text", async () => {
    const daily = Array.from({ length: 24 }, (_, index) => ({
      date: new Date(Date.UTC(2026, 10, 2 + index)).toISOString().slice(0, 10), count: index === 23 ? 2 : index % 3,
    }))
    fetchMock.mockResolvedValue(json({ ...summary, daily }))
    render(<QueryProvider><DashboardPage /></QueryProvider>)
    const chart = await screen.findByRole("region", { name: "Last 4 weeks" })
    const table = within(chart).getByRole("table")
    expect(within(table).getAllByRole("row")).toHaveLength(5)
    expect(within(table).getAllByRole("columnheader").map((cell) => cell.getAttribute("abbr"))).toEqual(
      ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"])
    expect(within(table).getByText(/\(today\): 2 logs$/)).toBeTruthy()
    expect(table.querySelectorAll(".dashboard-activity__day--future")).toHaveLength(4)
    expect(within(chart).getByText(`${daily.reduce((sum, day) => sum + day.count, 0)} logs on 16 of 24 days`)).toBeTruthy()
  })

  it("reads a tapped day's logs in a live readout under the chart", async () => {
    const daily = Array.from({ length: 24 }, (_, index) => ({
      date: new Date(Date.UTC(2026, 10, 2 + index)).toISOString().slice(0, 10), count: index === 23 ? 2 : index % 3,
    }))
    fetchMock.mockResolvedValue(json({ ...summary, daily }))
    render(<QueryProvider><DashboardPage /></QueryProvider>)
    const chart = await screen.findByRole("region", { name: "Last 4 weeks" })
    const readout = chart.querySelector(".dashboard-activity__readout")!
    expect(readout.getAttribute("aria-live")).toBe("polite")
    expect(readout.textContent).toBe("Tap a day to see its logs.")
    const day = within(chart).getByRole("button", { name: /\(today\): 2 logs$/ })
    expect(day.getAttribute("aria-pressed")).toBe("false")
    fireEvent.click(day)
    expect(day.getAttribute("aria-pressed")).toBe("true")
    expect(readout.textContent).toMatch(/\(today\): 2 logs$/)
    const other = within(chart).getByRole("button", { name: /Mon, Nov 2: 0 logs$/ })
    fireEvent.click(other)
    expect(readout.textContent).toMatch(/Nov 2: 0 logs$/)
    expect(day.getAttribute("aria-pressed")).toBe("false")
    fireEvent.click(other)
    expect(readout.textContent).toBe("Tap a day to see its logs.")
  })

  it("leaves the chart out for a backend that does not send days", async () => {
    fetchMock.mockResolvedValue(json(summary))
    render(<QueryProvider><DashboardPage /></QueryProvider>)
    const chart = await screen.findByRole("region", { name: "Last 4 weeks" })
    expect(within(chart).queryByRole("table")).toBeNull()
    expect(within(chart).getByText("Active habits")).toBeTruthy()
  })

  it("pads this week to Sunday with empty days", () => {
    const weeks = activityWeeks([{ date: "2026-11-30", count: 1 }, { date: "2026-12-01", count: 0 }])
    expect(weeks).toHaveLength(1)
    expect(weeks[0].map((day) => day.count)).toEqual([1, 0, null, null, null, null, null])
    expect(weeks[0].at(-1)?.date).toBe("2026-12-06")
  })
})
