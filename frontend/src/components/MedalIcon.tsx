import type { BadgeTier } from "./AchievementBadge"

export type MedalIconSize = "xs" | "sm" | "md" | "lg" | "xl"

/** A tier, or "none" for a habit that ended without a badge: the same medal as an empty dashed outline. */
export type MedalIconTier = BadgeTier | "none"

export interface MedalIconProps {
  tier: MedalIconTier
  /** xs 1rem, sm 1.5rem, md 2.5rem, lg 4rem, xl 6rem. */
  size?: MedalIconSize
  className?: string
}

/** Where the medal hangs in the 100 by 100 picture, and its starburst edge. */
const CENTER = { x: 50, y: 39 }
const POINTS = 11
const OUTER = 33.4
const INNER = 28.6
/** The face is small, so the starburst fringe around it is wide. */
const FACE = 19

/** Rounded so the server and the browser print the same numbers. */
const point = (radius: number, angle: number, cx = CENTER.x, cy = CENTER.y) =>
  `${(cx + Math.cos(angle) * radius).toFixed(2)},${(cy + Math.sin(angle) * radius).toFixed(2)}`

/** The starburst edge: a point every 1/11 of a turn, starting straight up. */
const STARBURST = Array.from({ length: POINTS * 2 }, (_, index) =>
  point(index % 2 === 0 ? OUTER : INNER, (index / (POINTS * 2)) * Math.PI * 2 - Math.PI / 2),
).join(" ")

/**
 * A medal with ribbon tails hanging below it, in the same flat style as the badge medals
 * (BadgeMedal): the tier's colour on the tails and the wide starburst fringe, its lighter face
 * colour on the small round face, and a shine. Decorative: say the tier in text beside it, as
 * everywhere else.
 */
export function MedalIcon({ tier, size = "md", className }: MedalIconProps) {
  const classes = ["medal-icon", className].filter(Boolean).join(" ")
  return (
    <svg viewBox="0 0 100 100" className={classes} data-tier={tier} data-size={size} aria-hidden="true">
      {/* The ribbon: two tails behind the medal, hanging down and out, with notched ends. The right one is in shade. */}
      <polygon className="medal-icon__ribbon" points="36,56 50,62 41,98 34,91 25,96" />
      <polygon className="medal-icon__ribbon medal-icon__ribbon--shade" points="64,56 50,62 59,98 66,91 75,96" />
      <polygon className="medal-icon__edge" points={STARBURST} strokeLinejoin="round" />
      <circle className="medal-icon__face" cx={CENTER.x} cy={CENTER.y} r={FACE} />
      <ellipse className="medal-icon__shine" cx="43" cy="32" rx="4.5" ry="2" transform="rotate(-38 43 32)" />
    </svg>
  )
}
