"use client"

import { useCallback, useEffect, useId, useRef, type ReactNode } from "react"
import { X } from "lucide-react"
import { Button } from "./Button"
import { trackModal } from "./modalState"

export interface ModalProps {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
}

/** The native modal dialog makes the rest of the page inert and traps focus. */
export function Modal({ open, onClose, title, description, children }: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descriptionId = useId()

  const animateClose = useCallback(() => {
    const dialog = dialogRef.current
    if (!dialog || !dialog.open) { onClose(); return }
    if (dialog.dataset.closing) return
    // Skip animation if reduced motion is preferred or in test environment (jsdom doesn't fire animationend)
    const skipAnimation = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ||
      typeof process !== "undefined" && process.env?.NODE_ENV === "test"
    if (skipAnimation) { onClose(); return }
    dialog.dataset.closing = "true"
    const done = () => { delete dialog.dataset.closing; onClose() }
    dialog.addEventListener("animationend", done, { once: true })
    setTimeout(done, 150) // fallback if animation event is missed
  }, [onClose])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!open || !dialog) return
    const trigger = document.activeElement
    const previousOverflow = document.body.style.overflow
    dialog.showModal()
    const untrack = trackModal(dialog)
    document.body.style.overflow = "hidden"
    return () => {
      delete dialog.dataset.closing
      dialog.close()
      untrack()
      document.body.style.overflow = previousOverflow
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus()
    }
  }, [open])

  return (
    <dialog ref={dialogRef} className="modal" aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => { event.preventDefault(); animateClose() }}
      onKeyDown={(event) => {
        if (event.key !== "Tab") return
        const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(
          'button, a[href], input, select, textarea, [tabindex]',
        )).filter((element) => element.tabIndex >= 0 && !element.matches(":disabled") && element.getClientRects().length > 0)
        const first = controls[0]
        const last = controls.at(-1)
        if (!first) {
          event.preventDefault()
          event.currentTarget.focus()
        } else if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last?.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }}>
      <div className="modal__header">
        <h2 id={titleId} className="text-h3">{title}</h2>
        <Button variant="ghost" size="sm" icon={X} aria-label="Close dialog" onClick={animateClose} />
      </div>
      {description && <p id={descriptionId} className="text-body text-secondary">{description}</p>}
      <div className="modal__content">{children}</div>
    </dialog>
  )
}
