"use client"

import { useEffect, useState } from "react"
import { Button } from "./Button"

export const SLOW_REQUEST_MS = 5000

/** For actions after a page opens. Initial page loading belongs to #357. */
export function RequestFeedback({ pending, label = "Saving your changes…", retry }: {
  pending: boolean
  label?: string
  retry?: () => void
}) {
  if (pending) return <PendingRequest label={label} />
  return retry ? <Button variant="secondary" className="self-start" onClick={retry}>Retry</Button> : null
}

// Mounted for one request, so the warning clock resets for every attempt.
function PendingRequest({ label }: { label: string }) {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), SLOW_REQUEST_MS)
    return () => window.clearTimeout(timer)
  }, [])
  return <div role="status" aria-live="polite" aria-atomic="true" className="request-feedback">
    <p>{label}</p>
    {slow && <p>This is taking longer than usual. The server may be waking up. Your request is still in progress; please wait.</p>}
  </div>
}
