import { readFileSync } from "node:fs"
import postcss from "postcss"
import { describe, expect, it } from "vitest"

const read = (file: string) => postcss.parse(readFileSync(`src/styles/components/${file}.css`, "utf8"))
/** The declarations a selector gets at the top level, or inside the phone media query. */
function declarations(file: string, selector: string, where: "base" | "phone") {
  const result: Record<string, string> = {}
  read(file).walkRules((rule) => {
    if (!rule.selectors.includes(selector)) return
    const parent = rule.parent
    const inPhone = parent?.type === "atrule" && (parent as postcss.AtRule).name === "media" && (parent as postcss.AtRule).params === "(--phone)"
    if ((where === "phone") !== inPhone) return
    rule.walkDecls((decl) => { result[decl.prop] = decl.value })
  })
  return result
}

describe("Join phone layout (#374)", () => {
  it("keeps the label of a summary row on one line and lets the value wrap instead", () => {
    expect(declarations("forms", ".confirm-summary dt", "base")["flex-shrink"]).toBe("0")
    expect(declarations("forms", ".confirm-summary dd", "base")["overflow-wrap"]).toBe("anywhere")
    expect(declarations("forms", ".confirm-summary dd", "base")["min-width"]).toBe("0")
  })
})

describe("Dashboard phone layout (#375)", () => {
  it("makes habit names and the best-streak link 44px tall", () => {
    expect(declarations("dashboard", ".dashboard-goal__name", "phone")["line-height"]).toBe("var(--touch-target)")
    expect(declarations("dashboard", ".dashboard-stat__note .garden-link", "phone")["line-height"]).toBe("var(--touch-target)")
    expect(declarations("dashboard", ".dashboard-goal", "phone")["padding-block"]).toBe("0")
  })
  it("shows the whole goals list instead of a nested scroller", () => {
    expect(declarations("dashboard", ".dashboard-goals__scroll", "base")["max-height"]).toBe("8.75rem")
    const phone = declarations("dashboard", ".dashboard-goals__scroll", "phone")
    expect(phone["max-height"]).toBe("none")
    expect(phone["overflow-y"]).toBe("visible")
  })
  it("shows the heat-map readout and 1.5rem days only on a phone", () => {
    expect(declarations("dashboard", ".dashboard-activity__readout", "base").display).toBe("none")
    expect(declarations("dashboard", ".dashboard-activity__readout", "phone").display).toBe("block")
    expect(declarations("dashboard", ".dashboard-activity__day", "phone")).toMatchObject({ width: "1.5rem", height: "1.5rem" })
  })
})

describe("Badges phone layout (#381)", () => {
  it("makes the Badges / History tabs and the history link 44px tall", () => {
    expect(declarations("history", ".look-back-tabs__link", "base")["min-height"]).toBe("2.5rem")
    expect(declarations("history", ".look-back-tabs__link", "phone")["min-height"]).toBe("var(--touch-target)")
    expect(declarations("history", ".habit-finishes__more", "phone")["min-height"]).toBe("var(--touch-target)")
    expect(declarations("history", ".habit-finishes__more", "phone")).toMatchObject({ display: "inline-flex", "align-items": "center" })
  })
})
