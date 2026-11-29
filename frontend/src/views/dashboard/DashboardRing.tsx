/**
 * A ring with its own text in the middle, in the style of ProgressRing. The middle text is the
 * accessible value, so it can say "62.5%" or "4 of 7" exactly.
 */
export function DashboardRing({ label, value, text, className }: {
  label: string
  /** 0 to 1, or null for no ring fill. */
  value: number | null
  text: string
  className?: string
}) {
  const percentage = value === null ? 0 : Math.round(Math.max(0, Math.min(1, value)) * 100)
  return (
    <div className={["progress-ring dashboard-ring", className].filter(Boolean).join(" ")}
      role="img" aria-label={`${label}: ${text}`}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle className="progress-ring__track" cx="50" cy="50" r="44" />
        <circle className="progress-ring__fill" cx="50" cy="50" r="44" pathLength="100"
          strokeLinecap="round" opacity={percentage === 0 ? 0 : 1}
          strokeDasharray={`${percentage} 100`} transform="rotate(-90 50 50)" />
      </svg>
      <span className="progress-ring__value dashboard-ring__value" aria-hidden="true">{text}</span>
    </div>
  )
}
