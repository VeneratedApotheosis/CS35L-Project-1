"use client"

import { useEffect, useRef, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { useAuth } from "@/auth/useAuth"
import { useBadgeNotifier } from "@/components/BadgeNotifier"
import { SLOW_REQUEST_MS } from "@/components/RequestFeedback"
import { Toast } from "@/components/Toast"
import { ApiError } from "./api"
import { formatDate } from "./goal"
import { habitKeys } from "./habits"
import { addActivity, deleteActivity } from "./logs"
import { useProfile } from "./useProfile"

type Notice = { message: string; error?: boolean; undo?: () => void; retry?: () => void }

/**
 * Logging a personal habit from a list (the Garden, the Dashboard): one write at a time, a toast with
 * Undo, and the habit queries refreshed after each change. Render `toast` once on the page.
 */
export function useActivityLog() {
  const { user } = useAuth()
  const profile = useProfile()
  const client = useQueryClient()
  const badges = useBadgeNotifier()
  const writing = useRef(false)
  const [noticeId, setNoticeId] = useState(0)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)

  const refresh = (userId: string) => void client.invalidateQueries({ queryKey: habitKeys.all(userId) })

  async function logToday(habitId: string) {
    if (writing.current || !user || !profile.data?.today) return
    writing.current = true
    setNoticeId((id) => id + 1)
    setBusy(true)
    try {
      const result = await addActivity(habitId, profile.data.today)
      refresh(user.id)
      badges.push(result.new_badges)
      setNotice({ message: "Activity logged for today.", undo: () => { void undoLog(habitId, result.log.id) } })
    } catch (error) {
      setNotice({ message: error instanceof ApiError && error.status === 401 ? "Your session expired. Sign in again to log activity." : "Couldn't log activity. Check your connection and try again.", error: true, retry: error instanceof ApiError && error.status === 401 ? undefined : () => { void logToday(habitId) } })
    } finally { writing.current = false; setBusy(false) }
  }

  /** Logs another day. The caller shows a failure, so this throws; success gets the same Undo toast. */
  async function logOn(habitId: string, date: string) {
    if (writing.current || !user) throw new Error("busy")
    writing.current = true
    setBusy(true)
    try {
      const result = await addActivity(habitId, date)
      refresh(user.id)
      badges.push(result.new_badges)
      setNoticeId((id) => id + 1)
      setNotice({ message: `Activity logged for ${formatDate(date)}.`, undo: () => { void undoLog(habitId, result.log.id) } })
    } finally { writing.current = false; setBusy(false) }
  }

  async function undoLog(habitId: string, logId: string) {
    if (writing.current || !user) return
    writing.current = true
    setNoticeId((id) => id + 1)
    setBusy(true)
    try {
      await deleteActivity(habitId, logId)
      refresh(user.id)
      setNotice({ message: "Activity removed." })
    } catch {
      setNotice({ message: "Couldn't undo activity. Try deleting it from habit details.", error: true, retry: () => { void undoLog(habitId, logId) } })
    } finally { writing.current = false; setBusy(false) }
  }

  const toast = busy ? <PendingActivityToast /> : notice && <Toast key={noticeId} message={notice.message} variant={notice.error ? "error" : "success"}
    onDismiss={() => setNotice(null)} duration={notice.error ? 30_000 : 5000}
    action={notice.retry ? { label: "Retry", onClick: notice.retry } : notice.undo ? { label: "Undo", onClick: notice.undo } : undefined} />

  return { logToday, logOn, busy, toast }
}

function PendingActivityToast() {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), SLOW_REQUEST_MS)
    return () => window.clearTimeout(timer)
  }, [])
  return <Toast loading message={slow ? "Saving your activity… This is taking longer than usual. The server may be waking up. Please wait." : "Saving your activity…"} onDismiss={() => {}} />
}
