/**
 * Whether the mouse has really moved on this page. A refresh with the cursor resting over a plant makes the
 * browser report the cursor as entering it, as the page still loads and shifts, which opened a hover card
 * that jumped and blinked as the layout settled. Hover cards wait for a real movement instead.
 */
let first: { x: number; y: number } | null = null
let moved = false
let watching = false

const MOVE_PX = 3

export function watchPointerMoved() {
  if (watching || typeof window === "undefined") return
  watching = true
  window.addEventListener("pointermove", (event) => {
    if (moved || event.pointerType === "touch") return
    if (!first) { first = { x: event.clientX, y: event.clientY }; return }
    if (Math.hypot(event.clientX - first.x, event.clientY - first.y) >= MOVE_PX) moved = true
  }, { capture: true, passive: true })
}

export function pointerHasMoved() {
  return moved
}
