// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { RequestFeedback, SLOW_REQUEST_MS } from "./RequestFeedback"

afterEach(() => { cleanup(); vi.useRealTimers() })
describe("request feedback (#358)", () => {
  it("announces pending immediately and warns only after five seconds", () => {
    vi.useFakeTimers()
    render(<RequestFeedback pending label="Saving your activity…" />)
    expect(screen.getByRole("status").textContent).toBe("Saving your activity…")
    act(() => vi.advanceTimersByTime(SLOW_REQUEST_MS - 1))
    expect(screen.queryByText(/taking longer/)).toBeNull()
    act(() => vi.advanceTimersByTime(1))
    expect(screen.getByRole("status").textContent).toContain("taking longer than usual")
  })
  it("clears the warning when a request ends and starts a fresh clock on retry", () => {
    vi.useFakeTimers()
    const retry = vi.fn()
    const view = render(<RequestFeedback pending />)
    act(() => vi.advanceTimersByTime(SLOW_REQUEST_MS))
    view.rerender(<RequestFeedback pending={false} retry={retry} />)
    expect(screen.queryByRole("status")).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: "Retry" }))
    expect(retry).toHaveBeenCalledTimes(1)
    view.rerender(<RequestFeedback pending />)
    expect(screen.queryByText(/taking longer/)).toBeNull()
  })
  it("stays quiet when there is no action in progress", () => {
    const { container } = render(<RequestFeedback pending={false} />)
    expect(container.textContent).toBe("")
  })
})
