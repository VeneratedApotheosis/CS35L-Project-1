import Link from "next/link"
import type { ReactNode } from "react"

/** A Dashboard section: a heading, the content, and an optional "See all" link beside the heading. */
export function DashboardSection({ id, title, more, children }: {
  id: string
  title: string
  more?: { href: string; label: string }
  children: ReactNode
}) {
  return (
    <section className="dashboard-section stack-md" aria-labelledby={id}>
      <div className="dashboard-section__head">
        <h2 className="text-h2" id={id}>{title}</h2>
        {more && <Link className="garden-link text-body-sm dashboard-section__more" href={more.href}>{more.label}</Link>}
      </div>
      {children}
    </section>
  )
}
