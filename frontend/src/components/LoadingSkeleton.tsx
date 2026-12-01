import { Card } from "./Card"

/** A page's loading state: the status line for screen readers, and grey placeholder cards for everyone else. */
export function LoadingSkeleton({ label, count = 3 }: { label: string; count?: number }) {
  return (
    <section aria-label={label} aria-busy="true" className="stack-md">
      <p role="status" className="text-body text-secondary">{label}</p>
      <div aria-hidden="true" className="stack-md">
        {Array.from({ length: count }, (_, key) => (
          <Card key={key} className="stack-sm">
            <div className="garden-placeholder garden-placeholder--name" />
            <div className="garden-placeholder garden-placeholder--goal" />
          </Card>
        ))}
      </div>
    </section>
  )
}
