import { readFileSync } from "node:fs"
import postcss from "postcss"
import { describe, expect, it } from "vitest"

it("lets the shelf measurement shrink to the phone section's available width", () => {
  const css = postcss.parse(readFileSync("src/styles/components/garden.css", "utf8"))
  const constrained = new Set<string>()
  css.walkAtRules("media", (media) => {
    if (media.params !== "(--phone)") return
    media.walkRules((rule) => {
      rule.walkDecls("grid-template-columns", (decl) => {
        if (decl.value === "minmax(0, 1fr)") rule.selectors.forEach((selector) => constrained.add(selector))
      })
    })
  })
  expect(constrained.has(".garden-section")).toBe(true)
  expect(constrained.has(".garden-section__body")).toBe(true)
})

it("counteracts the plant lift only for the Garden ground shadow and respects reduced motion", () => {
  const css = postcss.parse(readFileSync("src/styles/components/garden.css", "utf8"))
  let hover = false
  let reduced = false
  css.walkRules((rule) => {
    if (!rule.selectors.includes('.garden-plant[data-hot="true"] .pot__ground-shadow')) return
    rule.walkDecls("transform", (decl) => {
      if (rule.parent?.type === "root") hover = decl.value === "translateY(var(--ground-shadow-counter-lift))"
      if (rule.parent?.type === "atrule" && rule.parent.params === "(prefers-reduced-motion: reduce)") reduced = decl.value === "none"
    })
  })
  expect(hover).toBe(true)
  expect(reduced).toBe(true)
})

// A touch device can be wider than a phone. Keep the sheet and the hiding of the hover card in the
// same media rule so a hover card and a sheet cannot appear together.
describe("garden touch sheet styles", () => {
  it("places phone sheet facts beside the main actions and keeps the footer full width", () => {
    const css = postcss.parse(readFileSync("src/styles/components/garden.css", "utf8"))
    const declarations: Record<string, Record<string, string>> = {}
    css.walkAtRules("media", (media) => {
      if (media.params !== "(--phone)") return
      media.walkRules((rule) => {
        const values: Record<string, string> = {}
        rule.walkDecls((decl) => { values[decl.prop] = decl.value })
        declarations[rule.selector] = values
      })
    })
    expect(declarations['.garden-card[data-open="true"] .garden-card__side']["grid-template-columns"]).toBe("minmax(0, 1fr) minmax(0, 42%)")
    expect(declarations['.garden-card[data-open="true"] .garden-card__facts']["grid-column"]).toBe("1")
    expect(declarations['.garden-card[data-open="true"] .garden-card__facts']["grid-template-rows"]).toBe("subgrid")
    expect(declarations['.garden-card[data-open="true"] .garden-card__facts > div']["align-content"]).toBe("center")
    expect(declarations['.garden-card[data-open="true"] .garden-card__actions > .button']["grid-column"]).toBe("2")
    expect(declarations['.garden-card[data-open="true"] .garden-card__foot']["grid-column"]).toBe("1 / -1")
  })

  it("gives names the full first row and shows full names in an open card", () => {
    const css = postcss.parse(readFileSync("src/styles/components/garden.css", "utf8"))
    const values: Record<string, string> = {}
    let touch = false
    css.walkRules(".garden-card__name", (rule) => {
      if (rule.parent?.type === "root") {
        rule.walkDecls((decl) => { values[decl.prop] = decl.value })
      } else if (rule.parent?.type === "atrule" && rule.parent.params.includes("(hover: none)") && rule.parent.params.includes("(pointer: coarse)")) {
        const values: Record<string, string> = {}
        rule.walkDecls((decl) => { values[decl.prop] = decl.value })
        touch = values["white-space"] === "normal" && values["overflow-wrap"] === "anywhere"
      }
    })
    expect(values["grid-column"]).toBe("1 / -1")
    expect(values["-webkit-line-clamp"]).toBe("2")
    let open = false
    css.walkRules('.garden-card[data-open="true"] .garden-card__name', (rule) => {
      rule.walkDecls("-webkit-line-clamp", (decl) => { open = decl.value === "unset" })
    })
    expect(open).toBe(true)
    expect(touch).toBe(true)
  })

  it("places the streak to the right of the remaining-time line", () => {
    const css = postcss.parse(readFileSync("src/styles/components/garden.css", "utf8"))
    const values: Record<string, Record<string, string>> = {}
    for (const selector of [".garden-card__sub", ".garden-card__streak"]) {
      values[selector] = {}
      css.walkRules(selector, (rule) => {
        if (rule.parent?.type === "root") rule.walkDecls((decl) => { values[selector][decl.prop] = decl.value })
      })
    }
    expect(values[".garden-card__sub"]["grid-row"]).toBe("2")
    expect(values[".garden-card__streak"]["grid-row"]).toBe("2")
    expect(values[".garden-card__streak"]["justify-self"]).toBe("end")
  })

  it("hides the hover card's surface, and the card until it is clicked, wherever the card becomes a fixed sheet", () => {
    const css = postcss.parse(readFileSync("src/styles/components/garden.css", "utf8"))
    let checked = false
    css.walkAtRules("media", (media) => {
      let fixedSheet = false
      let hiddenSurface = false
      let hiddenUntilOpen = false
      media.walkRules((rule) => {
        if (rule.selectors.includes('.garden-card[data-open="true"]')) {
          rule.walkDecls("position", (decl) => { if (decl.value === "fixed") fixedSheet = true })
        }
        rule.walkDecls("display", (decl) => {
          if (decl.value !== "none") return
          hiddenSurface ||= rule.selectors.includes(".garden-card__surface")
          hiddenUntilOpen ||= rule.selectors.includes('.garden-card:not([data-open="true"])')
        })
      })
      if (!fixedSheet) return
      checked = true
      expect(media.params).toContain("(--phone)")
      expect(media.params).toContain("(hover: none)")
      expect(media.params).toContain("(pointer: coarse)")
      expect(hiddenSurface && hiddenUntilOpen).toBe(true)
    })
    expect(checked).toBe(true)
  })
})
