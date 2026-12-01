"use client"

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react"
import { createPortal } from "react-dom"
import { LoaderCircle, X } from "lucide-react"
import { Button } from "./Button"
import { subscribeModalState } from "./modalState"

export interface ToastProps {
  message: string
  onDismiss: () => void
  variant?: "success" | "error"
  duration?: number
  /** A pending operation stays visible until its owner replaces it. */
  loading?: boolean
  action?: { label: string; onClick: () => void }
  /** Extra class, such as `toast--raised` to sit above another toast. */
  className?: string
}

// Toasts can be rendered in different parts of the app. Share one stack and
// one visual viewport subscription while at least one toast is mounted.
let stackUsers = 0
let stopViewport: (() => void) | undefined

function acquireStack() {
  let stack = document.getElementById("toast-stack")
  if (!stack) {
    stack = document.createElement("div")
    stack.id = "toast-stack"
    stack.className = "toast-stack"
    document.body.appendChild(stack)
  }
  stackUsers++
  if (stackUsers === 1 && window.visualViewport) {
    const viewport = window.visualViewport
    const update = () => {
      // Use the visible viewport while the keyboard is dismissing too; focus
      // can leave an input before the keyboard has finished closing.
      const inset = viewport.scale === 1 ? Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop) : 0
      stack!.style.setProperty("--keyboard-inset", `${inset}px`)
    }
    viewport.addEventListener("resize", update)
    viewport.addEventListener("scroll", update)
    update()
    stopViewport = () => {
      viewport.removeEventListener("resize", update)
      viewport.removeEventListener("scroll", update)
      stack!.style.removeProperty("--keyboard-inset")
    }
  }
  return stack
}

function releaseStack() {
  stackUsers--
  if (stackUsers === 0) {
    stopViewport?.()
    stopViewport = undefined
  }
}

function subscribeStack(notify: () => void) {
  acquireStack()
  notify()
  return releaseStack
}

const getStack = () => document.getElementById("toast-stack")
const getServerStack = () => null

/** Mount a fresh Toast (or change its key) for each new notification. */
export function Toast({ message, onDismiss, variant = "success", duration = 5000, action, className, loading = false }: ToastProps) {
  const stack = useSyncExternalStore(subscribeStack, getStack, getServerStack)
  const cancelTimer = useRef<() => void>(() => {})
  const [exiting, setExiting] = useState(false)
  const toastRef = useRef<HTMLDivElement>(null)
  const onDismissRef = useRef(onDismiss)
  useEffect(() => { onDismissRef.current = onDismiss }, [onDismiss])

  const dismiss = useCallback(() => {
    cancelTimer.current()
    // Skip animation if reduced motion is preferred or in test environment (jsdom doesn't fire animationend)
    const el = toastRef.current
    const skipAnimation = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ||
      typeof process !== "undefined" && process.env?.NODE_ENV === "test"
    if (skipAnimation) { onDismissRef.current(); return }
    if (!el) { onDismissRef.current(); return }
    setExiting((prev) => {
      if (prev) return prev
      const done = () => onDismissRef.current()
      el.addEventListener("animationend", done, { once: true })
      setTimeout(done, 150) // fallback if animation event is missed
      return true
    })
  }, [])

  const dismissRef = useRef(dismiss)
  useEffect(() => { dismissRef.current = dismiss }, [dismiss])

  useEffect(() => {
    if (loading) return
    let remaining = duration
    let started = 0
    let timer: number | undefined
    let finished = false
    const cancel = () => {
      if (timer !== undefined) window.clearTimeout(timer)
      timer = undefined
      finished = true
    }
    cancelTimer.current = cancel
    const unsubscribe = subscribeModalState((open) => {
      if (finished) return
      if (open && timer !== undefined) {
        window.clearTimeout(timer)
        timer = undefined
        remaining = Math.max(0, remaining - (performance.now() - started))
      } else if (!open && timer === undefined) {
        started = performance.now()
        timer = window.setTimeout(() => {
          timer = undefined
          finished = true
          dismissRef.current()
        }, remaining)
      }
    })
    return () => { unsubscribe(); cancel() }
  }, [duration, loading])

  return stack && createPortal(
    <div ref={toastRef} className={["toast", `toast--${variant}`, className].filter(Boolean).join(" ")} data-exiting={exiting || undefined}>
      {loading && <LoaderCircle className="toast__spinner" size={20} aria-hidden="true" />}
      <p className="toast__message" role={variant === "error" ? "alert" : "status"} aria-atomic="true">
        {variant === "error" && <strong>Error: </strong>}{message}
      </p>
      {action && <Button variant="ghost" size="sm" onClick={() => { action.onClick(); dismiss() }}>{action.label}</Button>}
      {!loading && <Button variant="ghost" size="sm" icon={X} aria-label="Dismiss notification" onClick={dismiss} />}
    </div>, stack
  )
}
