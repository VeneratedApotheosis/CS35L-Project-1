import { fireEvent } from "@testing-library/react"
import { watchPointerMoved } from "@/views/garden/pointerMoved"

/** The Garden's hover cards wait for a real mouse movement (views/garden/pointerMoved), so a test that hovers moves the mouse once first. */
export function moveMouse() {
  watchPointerMoved()
  fireEvent.pointerMove(window, { clientX: 0, clientY: 0, pointerType: "mouse" })
  fireEvent.pointerMove(window, { clientX: 40, clientY: 40, pointerType: "mouse" })
}
