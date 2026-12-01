import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { NavBar } from "./NavBar"

describe("NavBar", () => {
  it("links to every screen", () => {
    const markup = renderToStaticMarkup(<NavBar currentPath="/" />)
    expect(markup).toContain('aria-label="Main navigation"')
    expect(markup.match(/<a[^>]*>/g)?.find((tag) => tag.includes('aria-current="page"')))
      .toContain('href="/"')
    expect(markup).toContain('href="/create"')
    expect(markup).toContain('href="/dashboard"')
    expect(markup).toContain('href="/settings"')
    expect(markup).toContain('href="/badges"')
    expect(markup).not.toContain('aria-disabled="true"')
  })

  it("keeps five distinctly named destinations and account actions out of the bar", () => {
    const markup = renderToStaticMarkup(<NavBar currentPath="/" />)
    for (const label of ["My Garden", "Dashboard", "Badges", "Settings", "Add Habit"]) {
      expect(markup).toContain(`aria-label="${label}"`)
    }
    expect(markup).not.toContain("Sign out")
    expect(markup.match(/<li\b/g)).toHaveLength(5)
  })

  it("marks only Add Habit as current on the creation route", () => {
    const markup = renderToStaticMarkup(<NavBar currentPath="/create" />)
    expect(markup.match(/aria-current="page"/g)).toHaveLength(1)
    expect(markup.match(/<a[^>]*>/g)?.find((tag) => tag.includes('aria-current="page"')))
      .toContain('href="/create"')
  })

  it("does not mark the garden current on a habit detail route", () => {
    const markup = renderToStaticMarkup(<NavBar currentPath="/habits/example" />)
    expect(markup).not.toContain('aria-current="page"')
  })

  it("marks only Dashboard current on the dashboard route", () => {
    const markup = renderToStaticMarkup(<NavBar currentPath="/dashboard" />)
    expect(markup.match(/aria-current="page"/g)).toHaveLength(1)
    expect(markup.match(/<a[^>]*>/g)?.find((tag) => tag.includes('aria-current="page"')))
      .toContain('href="/dashboard"')
  })

  it("marks only Settings current on the settings route", () => {
    const markup = renderToStaticMarkup(<NavBar currentPath="/settings" />)
    expect(markup.match(/aria-current="page"/g)).toHaveLength(1)
    expect(markup.match(/<a[^>]*>/g)?.find((tag) => tag.includes('aria-current="page"')))
      .toContain('href="/settings"')
  })

  it("keeps Badges current on the History tab", () => {
    const markup = renderToStaticMarkup(<NavBar currentPath="/history" />)
    expect(markup.match(/aria-current="page"/g)).toHaveLength(1)
    expect(markup.match(/<a[^>]*>/g)?.find((tag) => tag.includes('aria-current="page"')))
      .toContain('href="/badges"')
  })
})

describe("NavBar route boundaries", () => {
  it.each([
    ["/", "/"], ["/dashboard/", "/dashboard"], ["/settings/", "/settings"],
    ["/create/", "/create"], ["/create/step/", "/create"],
  ])("marks %s as %s", (path, href) => {
    const markup = renderToStaticMarkup(<NavBar currentPath={path} />)
    const active = markup.match(/<a[^>]*aria-current="page"[^>]*>/g) ?? []
    expect(active).toHaveLength(1)
    expect(active[0]).toContain(`href="${href}"`)
  })

  it.each(["/create-other", "/settings-extra", "/dashboard/other", "/habit"])("does not incorrectly select a destination for %s", (path) => {
    expect(renderToStaticMarkup(<NavBar currentPath={path} />)).not.toContain('aria-current="page"')
  })
})
