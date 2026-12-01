// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { QueryProvider } from "@/lib/QueryProvider"
import type { HabitWithStats } from "@/lib/habits"
import { GardenShelves, type GardenShelvesProps } from "./GardenShelves"
import { CLICK_MAX_MS, HOLD_MS, progressLine } from "./GardenPlant"
import { ACTIONS_WIDTH, HOVER_CARD_WIDTH } from "./gardenLayout"
import { moveMouse } from "@/test/mouse"
import { encouragement, progressTitle, remainingLine } from "./HabitCard"

const auth = vi.hoisted(() => {
  vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api.test")
  return { user: { id: "user-a" }, signOut: vi.fn(), getSession: vi.fn() }
})
vi.mock("@/auth/useAuth", () => ({ useAuth: () => auth }))
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }) }))
vi.mock("@/lib/supabase", () => ({ supabase: { auth: { getSession: auth.getSession } } }))
// The plants' drawings are not what these tests are about.
vi.mock("@/pottedPlant/plants/plantTypes", () => {
  const plant = { id: "pothos", label: "Pothos", blurb: "", Preview: () => <svg data-testid="plant" /> }
  return { DEFAULT_PLANT_TYPE: "pothos", PLANT_TYPES: [plant], plantTypeById: () => plant }
})

// jsdom has no modal dialogs, so open and close them by hand.
HTMLDialogElement.prototype.showModal = function showModal() { this.setAttribute("open", "") }
HTMLDialogElement.prototype.close = function close() { this.removeAttribute("open") }

const fetchMock = vi.fn()
const habit = (id: string, name: string, patch: Partial<HabitWithStats> = {}): HabitWithStats => ({
  id, owner_id: "user-a", name, description: null, plant_type: "pothos", target_count: 3,
  interval_count: 1, interval_unit: "week", num_periods: 8, start_date: "2026-11-01",
  created_at: `2026-11-0${id.length}T00:00:00Z`,
  stats: { state: "active", stage: 3, health: "healthy", overall_progress: 0.4,
    current_period: { number: 2, total: 8, start: "2026-11-14", end: "2026-11-21", count: 2, target: 3 } },
  ...patch,
})
const read = habit("a", "Read")
const walk = habit("bb", "Walk", { stats: { ...read.stats, state: "expired" } })

const onLogToday = vi.fn()
const onLogOn = vi.fn()
function show(habits: HabitWithStats[], props: Partial<GardenShelvesProps> = {}) {
  return render(
    <QueryProvider>
      <GardenShelves habits={habits} userId="user-a" today="2026-11-16" loggingDisabled={false}
        onLogToday={onLogToday} onLogOn={onLogOn} {...props} />
    </QueryProvider>,
  )
}
const plant = (name: RegExp | string) => screen.getByRole("button", { name })
/** Closed dialogs stay in the page, so find the one that is open. */
const openDialog = () => document.querySelector<HTMLElement>("dialog[open]")!

// The hover cards wait for a real mouse movement.
beforeAll(moveMouse)

beforeEach(() => {
  auth.getSession.mockResolvedValue({ data: { session: { access_token: "token-a" } } })
  fetchMock.mockResolvedValue(new Response(JSON.stringify({}), { status: 200, headers: { "Content-Type": "application/json" } }))
  vi.stubGlobal("fetch", fetchMock)
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.useRealTimers()
  vi.clearAllMocks()
})

describe("the shelves", () => {
  it("shows each habit as a plant button with the whole story in its label, its name, and a pot that adds a habit", () => {
    show([read, walk])
    expect(plant("Read, 2 of 3 this period, healthy")).toBeTruthy()
    expect(plant(/^Walk,/)).toBeTruthy()
    expect(screen.getAllByTestId("plant")).toHaveLength(2)
    expect(screen.getByRole("link", { name: "Add a habit" }).getAttribute("href")).toBe("/create")
  })

  it("keeps the plants in the order the habits were made", () => {
    show([walk, read])
    const names = screen.getAllByRole("button", { name: /,/ }).map((button) => button.getAttribute("aria-label")?.split(",")[0])
    expect(names).toEqual(["Read", "Walk"])
  })

  it("shows only the plant until the pointer comes: not even the name", () => {
    show([read])
    expect(screen.queryByRole("progressbar")).toBeNull()
    expect(document.querySelector(".garden-card")?.textContent ?? "").not.toContain("Read")
    expect(document.querySelector(".garden-card")).toBeNull()
  })

  it("puts at most four pots on a shelf, and starts another shelf for more", () => {
    const shelves = (count: number) => {
      cleanup()
      const names = Array.from({ length: count }, (_, index) => habit("x".repeat(index + 1), `Habit ${index}`))
      show(names)
      return document.querySelectorAll("[data-shelf]").length
    }
    expect(shelves(3)).toBe(1) // three plants and the add pot
    expect(shelves(4)).toBe(2) // the add pot is the fifth
    expect(shelves(8)).toBe(3) // nine pots
  })

  it("puts the finished habits on their own shelves beneath the active ones, with no add pot there", () => {
    show([read, walk])
    const active = screen.getAllByRole("button", { name: /^Read,/ })[0]
    const heading = screen.getByRole("heading", { name: "Completed garden" })
    const finished = screen.getByRole("button", { name: /^Walk,/ })
    expect(heading.compareDocumentPosition(active) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy()
    expect(heading.compareDocumentPosition(finished) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getAllByRole("link", { name: "Add a habit" })).toHaveLength(1)
  })

  it("has no completed garden until a habit has finished", () => {
    show([read])
    expect(screen.queryByRole("heading", { name: "Completed garden" })).toBeNull()
  })

  it("marks each finished plant with the level it reached, and running plants with none", () => {
    const levels = (["gold", "silver", "bronze", "none"] as const).map((badge, index) =>
      habit(`done-${index}`, `Done ${badge}`, { stats: { ...read.stats, state: "expired", badge } }))
    show([read, ...levels])
    expect(plant("Done gold, finished, Gold")).toBeTruthy()
    expect(plant("Done silver, finished, Silver")).toBeTruthy()
    expect(plant("Done bronze, finished, Bronze")).toBeTruthy()
    expect(plant("Done none, finished, No badge")).toBeTruthy()
    const markers = [...document.querySelectorAll(".garden-plant__level")].map((marker) => marker.getAttribute("data-tier"))
    expect(markers).toEqual(["gold", "silver", "bronze", "none"])
    const running = plant("Read, 2 of 3 this period, healthy").closest(".garden-plant")!
    expect(running.querySelector(".garden-plant__level")).toBeNull()
  })

  it("shows the level before Finished on a finished plant's card", () => {
    show([habit("gg", "Swim", { stats: { ...read.stats, state: "expired", badge: "gold" } })])
    fireEvent.pointerEnter(plant(/^Swim,/), { pointerType: "mouse" })
    const card = document.querySelector<HTMLElement>(".garden-card")!
    expect(card.textContent).toContain("Finished")
    const sub = card.querySelector(".garden-card__sub")!
    expect(sub.textContent).toBe("GoldFinished")
    expect(sub.querySelector(".history-level")?.textContent).toBe("Gold")
  })
})

describe("hover", () => {
  it("shows a card with the name, what is left, the progress pills and how far the goal is, and takes it away when the pointer leaves", () => {
    show([read])
    fireEvent.pointerEnter(plant(/^Read,/), { pointerType: "mouse" })
    const card = document.querySelector<HTMLElement>(".garden-card")!
    expect(within(card).getByRole("heading", { name: "Read" })).toBeTruthy()
    expect(card.textContent).toContain("5 days left this week")
    expect(card.textContent).toContain("Weekly progress")
    expect(card.textContent).toContain("2/3")
    expect(card.textContent).not.toContain("to reach your goal")
    expect(card.textContent).not.toContain("Hold the plant")
    const bar = within(card).getByRole("progressbar")
    expect(bar.getAttribute("aria-valuenow")).toBe("2")
    expect(bar.querySelectorAll(".habit-progress__step")).toHaveLength(3)
    expect(bar.querySelectorAll(".habit-progress__step--complete")).toHaveLength(2)
    // The card's square is behind the plant: its own element, ahead of the plant in the page.
    const surface = document.querySelector(".garden-card__surface")!
    expect(surface.compareDocumentPosition(document.querySelector(".garden-plant")!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    fireEvent.pointerLeave(plant(/^Read,/), { pointerType: "mouse" })
    expect(document.querySelector(".garden-card")).toBeNull()
    expect(document.querySelector(".garden-card__surface")).toBeNull()
  })

  it("does not change the card at all while a log is being saved, so nothing shifts when logging", () => {
    const view = show([read])
    fireEvent.pointerEnter(plant(/^Read,/), { pointerType: "mouse" })
    const before = document.querySelector(".garden-card")!.innerHTML
    view.rerender(
      <QueryProvider>
        <GardenShelves habits={[read]} userId="user-a" today="2026-11-16" loggingDisabled
          onLogToday={onLogToday} onLogOn={onLogOn} />
      </QueryProvider>,
    )
    expect(document.querySelector(".garden-card")!.innerHTML).toBe(before)
  })

  it("shows the streak in the card once it is known", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ ...read, stats: { ...read.stats, streak: 2 } }), { status: 200, headers: { "Content-Type": "application/json" } }))
    show([read])
    fireEvent.pointerEnter(plant(/^Read,/), { pointerType: "mouse" })
    expect(await screen.findByText("2 week streak")).toBeTruthy()
  })

  it("turns the goal into words: a goal met, a bigger goal, and a goal every few weeks", () => {
    const base = read.stats.current_period
    expect(encouragement(habit("e", "A", { stats: { ...read.stats, current_period: { ...base, count: 3 } } }))).toBe("Goal reached. Nice work!")
    expect(encouragement(habit("f", "B", { stats: { ...read.stats, current_period: { ...base, count: 0, target: 4 } } }))).toBe("4 more to reach your goal")
    expect(progressTitle(read)).toBe("Weekly progress")
    expect(progressTitle(habit("g", "C", { interval_count: 2 }))).toBe("Period progress")
    expect(progressTitle(habit("h", "D", { interval_unit: "month" }))).toBe("Monthly progress")
    expect(progressTitle(habit("i", "E", { interval_unit: "day" }))).toBe("Daily progress")
    expect(remainingLine(read, "2026-11-20")).toBe("1 day left this week")
    expect(remainingLine(read, "2026-11-21")).toBe("Ends today")
    expect(remainingLine(walk, "2026-11-16")).toBe("Finished")
    const soon = habit("c", "Run", { start_date: "2026-11-20", stats: { ...read.stats, state: "not_started" } })
    expect(remainingLine(soon, "2026-11-16")).toMatch(/^Starts .*20/)
  })

  it("draws one continuous bar for a goal of more than ten", () => {
    const base = read.stats.current_period
    show([habit("h", "Big", { stats: { ...read.stats, current_period: { ...base, count: 12, target: 20 } } })])
    fireEvent.pointerEnter(plant(/^Big,/), { pointerType: "mouse" })
    const bar = within(document.querySelector<HTMLElement>(".garden-card")!).getByRole("progressbar")
    expect(bar.querySelectorAll(".habit-progress__step")).toHaveLength(0)
    expect(bar.querySelector<HTMLElement>(".habit-progress__fill")!.style.width).toBe("60%")
  })

  it("is not shown for a touch, which has no hover", () => {
    show([read])
    fireEvent.pointerEnter(plant(/^Read,/), { pointerType: "touch" })
    expect(screen.queryByRole("progressbar")).toBeNull()
  })

  it("says what state a habit that is not running is in", () => {
    const soon = habit("c", "Run", { start_date: "2026-11-20", stats: { ...read.stats, state: "not_started" } })
    expect(progressLine(soon, "2026-11-16")).toMatch(/^Starts .*20/)
    expect(progressLine(walk, "2026-11-16")).toBe("Finished")
    expect(progressLine(read, "2026-11-20")).toBe("2 of 3 · 1 day left")
    expect(progressLine(read, "2026-11-21")).toBe("2 of 3 · ends today")
    expect(progressLine(read, "")).toBe("2 of 3")
  })
})

describe("hold", () => {
  const press = (button: HTMLElement) => fireEvent.pointerDown(button, { button: 0, isPrimary: true, clientX: 10, clientY: 10 })

  it("logs today after the hold time, with a ring filling meanwhile, and does not also open the panel", () => {
    vi.useFakeTimers()
    show([read])
    const button = plant(/^Read,/)
    press(button)
    expect(button.closest(".garden-plant")?.getAttribute("data-holding")).toBe("true")
    // The hover card stays up while it is held, even for a touch, which has no hover.
    expect(document.querySelector(".garden-card")).toBeTruthy()
    expect(onLogToday).not.toHaveBeenCalled()
    act(() => void vi.advanceTimersByTime(HOLD_MS))
    expect(onLogToday).toHaveBeenCalledWith("a")
    fireEvent.pointerUp(button)
    fireEvent.click(button, { detail: 1 })
    expect(screen.queryByRole("dialog", { name: "Read" })).toBeNull()
  })

  it("opens the panel for a normal click: a quick press and release", () => {
    vi.useFakeTimers()
    show([read])
    const button = plant(/^Read,/)
    press(button)
    act(() => void vi.advanceTimersByTime(CLICK_MAX_MS - 100))
    fireEvent.pointerUp(button)
    fireEvent.click(button, { detail: 1 })
    expect(onLogToday).not.toHaveBeenCalled()
    expect(screen.getByRole("dialog", { name: "Read" })).toBeTruthy()
  })

  it("opens neither the panel nor a log when a hold is let go before it is long enough to log", () => {
    vi.useFakeTimers()
    show([read])
    const button = plant(/^Read,/)
    press(button)
    act(() => void vi.advanceTimersByTime(HOLD_MS - 100))
    fireEvent.pointerUp(button)
    fireEvent.click(button, { detail: 1 })
    expect(onLogToday).not.toHaveBeenCalled()
    expect(screen.queryByRole("dialog", { name: "Read" })).toBeNull()
  })

  it("never opens the panel after a hold, even where holding cannot log (a finished habit, or a log being saved)", () => {
    vi.useFakeTimers()
    show([walk])
    const finished = plant(/^Walk,/)
    press(finished)
    act(() => void vi.advanceTimersByTime(HOLD_MS + 200))
    fireEvent.pointerUp(finished)
    fireEvent.click(finished, { detail: 1 })
    expect(screen.queryByRole("dialog", { name: "Walk" })).toBeNull()
    cleanup()
    show([read], { loggingDisabled: true })
    const busy = plant(/^Read,/)
    press(busy)
    act(() => void vi.advanceTimersByTime(HOLD_MS + 200))
    fireEvent.pointerUp(busy)
    fireEvent.click(busy, { detail: 1 })
    expect(screen.queryByRole("dialog", { name: "Read" })).toBeNull()
  })

  it("opens the panel for a keyboard click, which has no press", () => {
    show([read])
    fireEvent.click(plant(/^Read,/), { detail: 0 })
    expect(screen.getByRole("dialog", { name: "Read" })).toBeTruthy()
  })

  it("does nothing for a habit that has finished, or while another log is being saved", () => {
    vi.useFakeTimers()
    show([walk])
    press(plant(/^Walk,/))
    act(() => void vi.advanceTimersByTime(HOLD_MS))
    expect(onLogToday).not.toHaveBeenCalled()
    cleanup()
    show([read], { loggingDisabled: true })
    press(plant(/^Read,/))
    act(() => void vi.advanceTimersByTime(HOLD_MS))
    expect(onLogToday).not.toHaveBeenCalled()
  })

  it("has no options menu: a right-click opens nothing", () => {
    show([read])
    fireEvent.contextMenu(plant(/^Read,/))
    expect(screen.queryByRole("group")).toBeNull()
    expect(screen.queryByRole("dialog")).toBeNull()
  })
})

describe("touch interactions", () => {
  it("keeps the full long name and streak available in the opened card", async () => {
    const name = "A long habit name with plenty of detail that should remain accessible when the plant card opens"
    const longHabit = habit("long", name)
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ ...longHabit, stats: { ...longHabit.stats, streak: 2 } }), { status: 200, headers: { "Content-Type": "application/json" } }))
    show([longHabit])
    const button = screen.getByRole("button", { name: new RegExp(`^${name},`) })
    fireEvent.click(button, { detail: 1 })
    const card = screen.getByRole("dialog", { name })
    const heading = within(card).getByRole("heading", { name })
    expect(heading.tabIndex).toBe(0)
    heading.focus()
    expect(document.activeElement).toBe(heading)
    expect(await within(card).findByText("2 week streak")).toBeTruthy()
  })

  it("explains tap and hold and shows the hover information in the tapped card", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ ...read, stats: { ...read.stats, streak: 2 } }), { status: 200, headers: { "Content-Type": "application/json" } }))
    show([read])
    expect(screen.getByText("Tap a plant for details. Touch and hold to log today.")).toBeTruthy()
    const button = plant(/^Read,/)
    fireEvent.pointerEnter(button, { pointerType: "touch" })
    fireEvent.pointerDown(button, { pointerType: "touch", button: 0, isPrimary: true })
    fireEvent.pointerUp(button, { pointerType: "touch" })
    fireEvent.click(button, { detail: 1 })
    const panel = screen.getByRole("dialog", { name: "Read" })
    expect(panel.textContent).toContain("5 days left this week")
    expect(panel.textContent).not.toContain("to reach your goal")
    expect(within(panel).getByRole("progressbar").getAttribute("aria-valuenow")).toBe("2")
    expect(await within(panel).findByText("2 week streak")).toBeTruthy()
    fireEvent.click(within(panel).getByRole("button", { name: "Close" }))
    expect(screen.queryByRole("dialog", { name: "Read" })).toBeNull()
  })

  it("opens the date action after a tap and lets the user cancel it", async () => {
    show([read])
    const button = plant(/^Read,/)
    fireEvent.pointerDown(button, { pointerType: "touch", button: 0, isPrimary: true })
    fireEvent.pointerUp(button, { pointerType: "touch" })
    fireEvent.click(button, { detail: 1 })
    fireEvent.click(within(screen.getByRole("dialog", { name: "Read" })).getByRole("button", { name: "Choose date" }))
    expect(await screen.findByRole("dialog", { name: "Log another day" })).toBeTruthy()
    expect(screen.queryByRole("dialog", { name: "Read" })).toBeNull()
  })

  it("does not log when the browser cancels a touch", () => {
    vi.useFakeTimers()
    show([read])
    const button = plant(/^Read,/)
    fireEvent.pointerDown(button, { pointerType: "touch", button: 0, isPrimary: true })
    fireEvent.pointerCancel(button, { pointerType: "touch" })
    act(() => void vi.advanceTimersByTime(HOLD_MS))
    expect(onLogToday).not.toHaveBeenCalled()
    expect(button.closest(".garden-plant")?.getAttribute("data-holding")).toBe("false")
  })

  it("logs once after a touch hold and cancels a hold when scrolling", () => {
    vi.useFakeTimers()
    show([read])
    const button = plant(/^Read,/)
    fireEvent.pointerDown(button, { pointerType: "touch", button: 0, isPrimary: true, clientX: 10, clientY: 10 })
    expect(button.closest(".garden-plant")?.getAttribute("data-holding")).toBe("true")
    fireEvent.scroll(window)
    act(() => void vi.advanceTimersByTime(HOLD_MS))
    expect(onLogToday).not.toHaveBeenCalled()
    fireEvent.pointerDown(button, { pointerType: "touch", button: 0, isPrimary: true, clientX: 10, clientY: 10 })
    act(() => void vi.advanceTimersByTime(HOLD_MS))
    fireEvent.pointerUp(button, { pointerType: "touch" })
    fireEvent.click(button, { detail: 1 })
    expect(onLogToday).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole("dialog", { name: "Read" })).toBeNull()
  })
})

describe("the open card", () => {
  const open = () => {
    fireEvent.click(plant(/^Read,/), { detail: 1 })
    return screen.getByRole("dialog", { name: "Read" })
  }

  it("is the hover card grown on a click, with the overview and the quick actions, and not a page-wide modal", () => {
    show([read])
    const panel = open()
    expect(panel.classList.contains("garden-card")).toBe(true)
    expect(panel.getAttribute("data-open")).toBe("true")
    expect(panel.closest("dialog")).toBeNull()
    expect(panel.textContent).toContain("5 days left this week")
    expect(within(panel).getByRole("heading", { name: "Read" })).toBeTruthy()
    expect(within(panel).getByRole("progressbar").getAttribute("aria-valuenow")).toBe("2")
    expect(panel.textContent).not.toContain("to reach your goal")
    expect(within(panel).getByRole("link", { name: "View details" }).getAttribute("href")).toBe("/habit?id=a")
    fireEvent.click(within(panel).getByRole("button", { name: "Log today" }))
    expect(onLogToday).toHaveBeenCalledWith("a")
    expect(screen.queryByRole("dialog", { name: "Read" })).toBeNull()
  })

  it("has no buttons on hover alone, and grows sideways to hold them once clicked, with the plant's part where it was", () => {
    show([read])
    fireEvent.pointerEnter(plant(/^Read,/), { pointerType: "mouse" })
    const card = document.querySelector<HTMLElement>(".garden-card")!
    const surface = document.querySelector<HTMLElement>(".garden-card__surface")!
    expect(within(card).queryByRole("button")).toBeNull()
    expect(card.getAttribute("role")).toBeNull()
    expect(card.style.width).toBe(`${HOVER_CARD_WIDTH}px`)
    const left = parseFloat(card.style.left)
    const height = card.style.height
    open()
    expect(card.style.width).toBe(`${HOVER_CARD_WIDTH + ACTIONS_WIDTH}px`)
    expect(card.style.height).toBe(height)
    expect(surface.style.width).toBe(card.style.width)
    expect(surface.style.left).toBe(card.style.left)
    // Toward the right the left edge stays, toward the left it moves out by the buttons' column.
    const grewLeft = card.getAttribute("data-side") === "left"
    expect(parseFloat(card.style.left)).toBe(grewLeft ? left - ACTIONS_WIDTH : left)
    expect(card.querySelector(".garden-card__content")).toBeTruthy()
  })

  it("closes on a press anywhere outside it, and on Escape", () => {
    show([read])
    open()
    fireEvent.pointerDown(document.body)
    expect(screen.queryByRole("dialog", { name: "Read" })).toBeNull()
    open()
    fireEvent.keyDown(document, { key: "Escape" })
    expect(screen.queryByRole("dialog", { name: "Read" })).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole("button", { name: /^Read,/ }))
  })

  it("stays open for a press inside it", () => {
    show([read])
    fireEvent.pointerDown(within(open()).getByText("Weekly progress"))
    expect(screen.getByRole("dialog", { name: "Read" })).toBeTruthy()
  })

  it("is closed by a second click on the same plant, and moves to another plant that is clicked", () => {
    show([read, habit("bb", "Walk")])
    open()
    fireEvent.pointerDown(plant(/^Read,/))
    fireEvent.click(plant(/^Read,/), { detail: 1 })
    expect(screen.queryByRole("dialog", { name: "Read" })).toBeNull()
    open()
    fireEvent.pointerDown(plant(/^Walk,/))
    fireEvent.click(plant(/^Walk,/), { detail: 1 })
    expect(screen.queryByRole("dialog", { name: "Read" })).toBeNull()
    expect(screen.getByRole("dialog", { name: "Walk" })).toBeTruthy()
  })

  it("stays open, with its buttons, even once the pointer has gone", () => {
    show([read])
    fireEvent.pointerEnter(plant(/^Read,/), { pointerType: "mouse" })
    const panel = open()
    fireEvent.pointerLeave(plant(/^Read,/), { pointerType: "mouse" })
    expect(document.querySelector(".garden-card")).toBe(panel)
    expect(document.querySelector(".garden-card__surface")).toBeTruthy()
    expect(within(panel).getByRole("button", { name: "Log today" })).toBeTruthy()
  })

  it("fills the column's top with what the card does not say, and the buttons are below", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ ...read, stats: { ...read.stats, streak: 2, consistency: { successful: 1, completed: 2, rate: 0.5 } } }), { status: 200, headers: { "Content-Type": "application/json" } }))
    show([read])
    const panel = open()
    const facts = panel.querySelector<HTMLElement>(".garden-card__facts")!
    expect(facts.textContent).toContain("Week 2 of 8")
    expect(facts.textContent).not.toContain("Healthy")
    expect(facts.textContent).toContain("Nov 1")
    expect(await within(facts).findByText("50%")).toBeTruthy()
    expect(facts.compareDocumentPosition(within(panel).getByRole("button", { name: "Log today" })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it("closes when the pointer comes onto another plant, but not onto its own", () => {
    show([read, habit("bb", "Walk")])
    open()
    fireEvent.pointerEnter(plant(/^Read,/), { pointerType: "mouse" })
    expect(screen.getByRole("dialog", { name: "Read" })).toBeTruthy()
    fireEvent.pointerEnter(plant(/^Walk,/), { pointerType: "mouse" })
    expect(screen.queryByRole("dialog", { name: "Read" })).toBeNull()
  })

  it("stays open when a touch lands on another plant: that is a tap, which moves it itself", () => {
    show([read, habit("bb", "Walk")])
    open()
    fireEvent.pointerEnter(plant(/^Walk,/), { pointerType: "touch" })
    expect(screen.getByRole("dialog", { name: "Read" })).toBeTruthy()
  })

  it("puts focus on its first button, so the keyboard can use it at once", () => {
    show([read])
    const panel = open()
    expect(document.activeElement).toBe(within(panel).getByRole("button", { name: "Log today" }))
  })

  it("goes away once the pointer is gone and it is closed, and closes with its close button", () => {
    show([read])
    fireEvent.pointerEnter(plant(/^Read,/), { pointerType: "mouse" })
    const panel = open()
    fireEvent.pointerLeave(plant(/^Read,/), { pointerType: "mouse" })
    fireEvent.click(within(panel).getByRole("button", { name: "Close" }))
    expect(screen.queryByRole("dialog", { name: "Read" })).toBeNull()
    expect(document.querySelector(".garden-card")).toBeNull()
  })

  it("does not offer logging for a habit that has finished", () => {
    show([walk])
    fireEvent.click(plant(/^Walk,/), { detail: 1 })
    const panel = screen.getByRole("dialog", { name: "Walk" })
    expect(within(panel).queryByRole("button", { name: "Log today" })).toBeNull()
    expect(within(panel).getByRole("button", { name: "Delete habit" })).toBeTruthy()
  })

  it("turns logging off while another log is being saved", () => {
    show([read], { loggingDisabled: true })
    expect((within(open()).getByRole("button", { name: "Log today" }) as HTMLButtonElement).disabled).toBe(true)
  })

  it("asks before deleting", () => {
    show([read])
    fireEvent.click(within(open()).getByRole("button", { name: "Delete habit" }))
    expect(openDialog().textContent).toContain("Delete this habit?")
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe("log another day", () => {
  const open = () => {
    fireEvent.click(plant(/^Read,/), { detail: 1 })
    fireEvent.click(within(screen.getByRole("dialog", { name: "Read" })).getByRole("button", { name: "Choose date" }))
    return openDialog()
  }
  const pick = (dialog: HTMLElement, date: string) =>
    fireEvent.click(dialog.querySelector(`[data-day="${date}"] button`)!)
  const save = (dialog: HTMLElement) => fireEvent.submit(within(dialog).getByLabelText("Day").closest("form")!)

  it("only allows days from the period's start to today", () => {
    show([read])
    const dialog = open()
    expect((dialog.querySelector('[data-day="2026-11-13"] button') as HTMLButtonElement).disabled).toBe(true)
    expect((dialog.querySelector('[data-day="2026-11-14"] button') as HTMLButtonElement).disabled).toBe(false)
    expect((dialog.querySelector('[data-day="2026-11-16"] button') as HTMLButtonElement).disabled).toBe(false)
    expect((dialog.querySelector('[data-day="2026-11-17"] button') as HTMLButtonElement).disabled).toBe(true)
  })

  it("refuses a day outside that range without calling the server", () => {
    show([read])
    const dialog = open()
    pick(dialog, "2026-11-10")
    save(dialog)
    expect(within(dialog).getByRole("alert", { hidden: true }).textContent).toContain("Choose a day from")
    expect(onLogOn).not.toHaveBeenCalled()
  })

  it("logs the chosen day and closes", async () => {
    onLogOn.mockResolvedValue(undefined)
    show([read])
    const dialog = open()
    pick(dialog, "2026-11-15")
    await act(async () => save(dialog))
    expect(onLogOn).toHaveBeenCalledWith("a", "2026-11-15")
    expect(dialog.hasAttribute("open")).toBe(false)
  })

  it("shows why it failed and stays open", async () => {
    onLogOn.mockRejectedValue(new Error("offline"))
    show([read])
    const dialog = open()
    pick(dialog, "2026-11-15")
    await act(async () => save(dialog))
    expect(within(dialog).getByRole("alert", { hidden: true }).textContent).toContain("Couldn't log activity")
    expect(dialog.hasAttribute("open")).toBe(true)
  })
})
