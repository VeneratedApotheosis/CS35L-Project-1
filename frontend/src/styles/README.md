# Figma Make design system

This is the design system of the Next.js + React + TypeScript frontend, based on the supplied Figma Make CSS. The design rules are in [docs/frontend/design.md](../../../docs/frontend/design.md).

## Structure

- `globalStyles.css` imports the tokens, the two themes and every file in `components/`. `app/layout.tsx` imports it once.
- `tokens/` holds the palette (`colors.css`), type (`typography.css`), spacing (`spacing.css`) and effects (`effects.css`: line weights, shadows, transitions, z-index).
- `themes/light.css` and `themes/dark.css` map the palette to surface and text tokens. `ThemeScript` (in `app/`) sets `data-theme` before first paint, and `ThemeProvider` keeps the choice in `localStorage` under `app-theme`.
- `components/` holds the CSS of each component or screen, one file per area.
- `breakpoints.json` holds the phone breakpoint (52rem). Write it as `(--phone)` or `(--not-phone)` in a media or container query; `frontend/phone-breakpoint.mjs` expands it at build time.
- `ThemeProvider` is already wrapped around the app in `app/providers.tsx`.
- A global `prefers-reduced-motion` rule at the end of `globalStyles.css` cuts every animation and transition. Only the hold-to-log progress bar on `PlantCard` is exempt.

## Theme usage

```tsx
import { useTheme } from "@/styles/ThemeProvider";

function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();

  return <button className="button button--secondary" onClick={toggleTheme}>
    Switch to {theme === "light" ? "dark" : "light"} mode
  </button>;
}
```

## Button usage

```tsx
<button className="button button--primary button--md">Save</button>
<button className="button button--secondary button--sm">Cancel</button>
<button className="button button--ghost">More</button>
<button className="button button--danger">Delete</button>
```

## Lucide usage

`lucide-react` is installed. Use the `Icon` component (`components/Icon.tsx`), which adds the `.icon` classes:

```tsx
import { Calendar } from "lucide-react";
import { Icon } from "@/components/Icon";

<Icon icon={Calendar} size="md" aria-hidden="true" />
```

Lucide uses `currentColor` by default, so the icon inherits the surrounding text color. Sizes are `xs`, `sm`, `md`, `lg` and `xl`.

## Source fidelity notes

- The palette, M PLUS Rounded 1c font, large rounded visual language, responsive spacing, and button variant colors are taken from the supplied Figma Make CSS.
- The source did not define a complete application dark-theme surface system. The dark semantic surfaces in `themes/dark.css` are sensible extensions of the supplied ink/oat/cream palette, not literal source values.
- Input and card styles are starter conventions inferred from the design language; the supplied CSS did not specify those components.
- The original Figma CSS used `--radius-large: 3.5rem` and `--radius-medium: 2rem` for its style-book showcase. This system reuses those as design tokens; individual controls use smaller radii where appropriate.
