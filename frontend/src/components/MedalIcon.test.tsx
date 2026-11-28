// @vitest-environment jsdom
import { readFileSync } from "node:fs"
import { cleanup, render } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import { MedalIcon } from "./MedalIcon"

afterEach(cleanup)

const medal = () => document.querySelector("svg.medal-icon")!

describe("MedalIcon", () => {
  it("draws ribbon tails, a starburst edge, a round face and a shine, hidden from screen readers", () => {
    render(<MedalIcon tier="gold" />)
    expect(medal().getAttribute("aria-hidden")).toBe("true")
    expect(medal().querySelectorAll(".medal-icon__ribbon")).toHaveLength(2)
    // 11 points, so 22 corners alternating out and in.
    expect(medal().querySelector(".medal-icon__edge")!.getAttribute("points")!.split(" ")).toHaveLength(22)
    expect(medal().querySelector("circle.medal-icon__face")).toBeTruthy()
    expect(medal().querySelector(".medal-icon__star")).toBeNull()
    expect(medal().querySelector(".medal-icon__shine")).toBeTruthy()
  })

  it("is medium by default and takes the tier, size and class", () => {
    render(<MedalIcon tier="bronze" />)
    expect(medal().getAttribute("data-size")).toBe("md")
    cleanup()
    render(<MedalIcon tier="platinum" size="xs" className="extra" />)
    expect(medal().getAttribute("data-tier")).toBe("platinum")
    expect(medal().getAttribute("data-size")).toBe("xs")
    expect(medal().getAttribute("class")).toBe("medal-icon extra")
  })

  it("draws an ended-without-a-badge medal with the same shape", () => {
    render(<MedalIcon tier="none" />)
    expect(medal().getAttribute("data-tier")).toBe("none")
    expect(medal().querySelector(".medal-icon__edge")).toBeTruthy()
    const css = readFileSync("src/styles/components/badges.css", "utf8")
    expect(css).toContain(`.medal-icon[data-tier="none"]`)
  })

  it("has colours for every tier and a width for every size in badges.css", () => {
    const css = readFileSync("src/styles/components/badges.css", "utf8")
    for (const tier of ["bronze", "silver", "gold", "platinum"]) {
      expect(css).toContain(`.medal-icon[data-tier="${tier}"]`)
    }
    for (const size of ["xs", "sm", "lg", "xl"]) {
      expect(css).toContain(`.medal-icon[data-size="${size}"]`)
    }
  })
})
