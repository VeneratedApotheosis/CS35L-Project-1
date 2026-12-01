"use client"

import { useEffect, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { LoaderCircle } from "lucide-react"
import { useAuth } from "./useAuth"

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!loading && !user) router.replace("/login")
  }, [loading, user, router])

  if (loading || !user) {
    return (
      <div className="auth-loading">
        <LoaderCircle className="auth-loading__spinner" size={32} aria-label="Loading" />
      </div>
    )
  }
  return <>{children}</>
}
