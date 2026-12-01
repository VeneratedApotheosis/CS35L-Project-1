"use client"

import { useCallback, useSyncExternalStore } from "react"

const STORAGE_KEY = "garden-name-tags"
const listeners = new Set<() => void>()

/** Name tags under the Garden's plants: on unless the person turned them off, kept in this browser like the theme. */
function read(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== "off"
  } catch {
    return true
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  window.addEventListener("storage", listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener("storage", listener)
  }
}

export function useNameTags(): [boolean, (show: boolean) => void] {
  const show = useSyncExternalStore(subscribe, read, () => true)
  const set = useCallback((next: boolean) => {
    try {
      localStorage.setItem(STORAGE_KEY, next ? "on" : "off")
    } catch {
      // Storage is blocked: the choice lasts until the page is closed, which is as long as it can.
    }
    listeners.forEach((listener) => listener())
  }, [])
  return [show, set]
}
