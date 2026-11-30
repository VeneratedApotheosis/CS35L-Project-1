import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

// Regression checks for the semantic tokens that failed the #347 browser audit.
const palette = readFileSync("src/styles/tokens/colors.css", "utf8")
function tokens(theme: string) {
  const css = palette + readFileSync(`src/styles/themes/${theme}.css`, "utf8")
  const values = Object.fromEntries([...css.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((match) => [match[1], match[2].trim()]))
  function get(name: string): string {
    const value = values[name]!
    const variable = value.match(/^var\((--[\w-]+)\)$/)
    return variable ? get(variable[1]!) : value
  }
  return get
}
function luminance(color: string) {
  const rgb = [1, 3, 5].map((offset) => parseInt(color.slice(offset, offset + 2), 16) / 255)
    .map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  return rgb[0]! * 0.2126 + rgb[1]! * 0.7152 + rgb[2]! * 0.0722
}
function contrast(a: string, b: string) {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y)
  return (high! + 0.05) / (low! + 0.05)
}
for (const theme of ["light", "dark"]) describe(`${theme} contrast (#347)`, () => {
  const get = tokens(theme)
  it("keeps ordinary text and links readable on page and card surfaces", () => {
    for (const fg of ["--color-text", "--color-text-secondary", "--color-text-muted", "--color-link"]) {
      for (const bg of ["--color-background", "--color-surface", "--color-surface-secondary", "--color-surface-elevated"]) {
        expect(contrast(get(fg), get(bg)), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })
  it("preserves button text contrast in normal and hover states", () => {
    for (const kind of ["primary", "danger"]) {
      expect(contrast(get(`--color-${kind}-text`), get(`--color-${kind}`))).toBeGreaterThanOrEqual(4.5)
      expect(contrast(get(`--color-${kind}-hover-text`), get(`--color-${kind}-hover`))).toBeGreaterThanOrEqual(4.5)
    }
  })
  it("makes health marks, progress and focus distinguishable from their surfaces", () => {
    for (const fg of ["--color-health-healthy", "--color-health-slightly-wilted", "--color-health-wilted", "--color-link", "--color-focus"]) {
      for (const bg of ["--color-surface", "--color-surface-secondary", "--color-surface-elevated"]) {
        expect(contrast(get(fg), get(bg)), `${fg} on ${bg}`).toBeGreaterThanOrEqual(3)
      }
    }
  })
})
