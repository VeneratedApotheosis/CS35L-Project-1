import { Suspense } from "react"
import { JoinRoute } from "./JoinRoute"

export const metadata = { title: "Join a habit" }

export default function JoinPage() {
  return <Suspense fallback={<main><p role="status">Loading invite…</p></main>}><JoinRoute /></Suspense>
}
