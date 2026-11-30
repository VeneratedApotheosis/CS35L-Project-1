// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { QueryProvider } from "@/lib/QueryProvider"
import { HabitFinishes } from "./HabitFinishes"

const auth = vi.hoisted(() => {
  vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api.test")
  return { user: { id: "ella" }, getSession: vi.fn(), signOut: vi.fn() }
})
vi.mock("@/auth/useAuth", () => ({ useAuth: () => auth }))
vi.mock("@/lib/supabase", () => ({ supabase: { auth: { getSession: auth.getSession } } }))
vi.mock("@/pottedPlant/plants/plantTypes", () => ({ plantTypeById: () => ({ Preview: ({ stage }: { stage: number }) => <svg data-stage={stage} /> }) }))
const row = { id: "personal", name: "Read alone", plant_type: "pothos", start_date: "2026-10-05", last_day: "2026-11-01", end_date: "2026-11-02", interval_count: 1, interval_unit: "week", target_count: 1, num_periods: 4, badge: "gold", final_progress: 1, final_consistency: 1, periods_met: 4, periods_total: 4, total_logs: 4, best_streak: 4, stage: 4, health: "healthy" }
const fetchMock = vi.fn()
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
beforeEach(() => {
  auth.user = { id: "ella" }
  auth.getSession.mockResolvedValue({ data: { session: { access_token: "audit-token" } } })
  fetchMock.mockResolvedValue(json({ habits: [row, { ...row, id: "shared", name: "Read together", shared: true, badge: "bronze", stage: 2 }], total: 2, limit: 20, offset: 0 }))
  vi.stubGlobal("fetch", fetchMock)
})
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.clearAllMocks() })
const open = () => render(<QueryProvider><HabitFinishes /></QueryProvider>)

describe("Habit finishes on Badges (#342)", () => {
  it("shows personal and shared levels, group stage, the Shared marker and the right routes", async () => {
    open()
    const list = await screen.findByRole("list", { name: "Habit finishes" })
    const personal = within(list).getByRole("link", { name: /Read alone/ })
    const shared = within(list).getByRole("link", { name: /Read together/ })
    expect(personal.getAttribute("href")).toBe("/habit?id=personal")
    expect(shared.getAttribute("href")).toBe("/shared-habit?id=shared")
    expect(shared.textContent).toContain("Shared")
    expect(shared.textContent).toContain("Bronze")
    expect(shared.querySelector("svg")?.getAttribute("data-stage")).toBe("2")
    expect(fetchMock.mock.calls[0][0]).toContain("/me/history?")
  })
  it("has a friendly empty state", async () => {
    fetchMock.mockResolvedValue(json({ habits: [], total: 0, limit: 20, offset: 0 }))
    open()
    await screen.findByText("Keep growing. Your first finished habit will appear here.")
  })
  it("supports retry without discarding an already loaded achievement grid", async () => {
    fetchMock.mockResolvedValueOnce(json({ error: { code: "error" } }, 500))
    open()
    fireEvent.click(await screen.findByRole("button", { name: "Retry finishes" }))
    await screen.findByRole("link", { name: /Read together/ })
  })
  it("offers sign-in recovery on 401", async () => {
    fetchMock.mockResolvedValue(json({ error: { code: "unauthorized" } }, 401))
    open()
    fireEvent.click(await screen.findByRole("button", { name: "Sign in again" }))
    expect(auth.signOut).toHaveBeenCalledOnce()
    expect(screen.queryByRole("list")).toBeNull()
  })
})
