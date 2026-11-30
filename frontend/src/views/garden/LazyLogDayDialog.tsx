"use client"

import dynamic from "next/dynamic"

/** The calendar and its date library are needed only after someone chooses a date. */
export const LazyLogDayDialog = dynamic(() => import("./LogDayDialog").then((module) => module.LogDayDialog), {
  ssr: false,
  loading: () => <p role="status">Opening date picker…</p>,
})
