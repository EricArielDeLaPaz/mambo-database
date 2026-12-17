# Mambo Database Importer (Figma plugin)

Builds a design system exported from Mambo Database inside the open Figma file: variables with Light and Dark modes, text and shadow styles, ten ready-to-use component sets bound to those variables, icons and a color overview.

## Two ways to use it
1. One step: run the plugin on the zip. It builds everything.
2. Native import first: drag the files in the zip's `figma/` folder into Figma's Variables panel (collections named exactly `Primitives`, `Semantic`, `Component`), then run the plugin. It reuses those collections by name and adds the styles, icons, components and overview.

## Install it once
1. In Mambo Database, open Design systems, then Export, then Everything (.zip).
2. In the Figma desktop app: Figma menu, Plugins, Development, Import new plugin from manifest..., and pick `manifest.json` from this folder.
3. Run Plugins, Development, Mambo Database Importer. Choose the zip, leave the boxes you want ticked, press Add to this Figma file.

## What each box builds
- **Variables:** `Primitives` (one mode, Value, hidden from publishing), `Semantic` and `Component` (Light and Dark). Semantic variables alias Primitives, and Component variables alias Semantic. Scopes and the Web code syntax (for example `var(--color-surface-canvas)`) are set. Existing variables with the same name are updated in place, so bindings survive.
- **Styles:** `typography/display`, `heading`, `title`, `body`, `body-small`, `label`, `caption` with real family, size, weight, line height and letter spacing, and `shadow/sm`, `md`, `lg`, `xl` effect styles.
- **Core components:** the `Components` page. A Theme previews section (Light and Dark frames side by side) comes first, then three sections: Actions and navigation (Button, Tabs with a Tab Bar, Navbar), Form controls (Input, Select, Checkbox) and Surfaces and feedback (Card, Badge, Alert, Dialog). Each set has a compact spec header (component name, code name, Variant and State props, token prefix). Every variant uses Auto Layout, and fills, strokes, corner radii, padding, gaps and sizes are bound to Component variables.
- **Icons:** the `Icons` page. Pick a base size of 24px (default) or 16px. Each SVG is scaled proportionally and centered in a square component of that size, then grouped by icon set with a count and the name under each tile. An SVG that cannot be read is skipped with a notice and the run continues.
- **Overview and documentation:** the `Overview` page shows every color with Light and Dark samples, the CSS variable and hex, typography specimens that use the real text styles, shadows, the brand gradient, the focus ring, spacing bars, 24px and 44px touch targets, corner radii, border widths and motion tokens. The `Design System` page holds the documentation for people and AI: a header with live counts, a page index, the token rules and a component index with Figma MCP and Code Connect handoff notes.

## Pages
The plugin keeps four pages in this order: Design System, Overview, Icons, Components. A blank default Page 1 is renamed to Design System. Pages with your own work are kept. Running again replaces only what the plugin generated, including loose variant components left by an interrupted run. Your own frames are never touched.

## Variable scopes
Primitives and code-only tokens (duration, z, breakpoint, motion) are hidden from publishing and from every picker. Semantic and Component variables only appear where they make sense: surfaces in fills, text colors in text fill, borders in stroke, radii in corner radius, padding and gaps in gap, sizes in width and height.

## Notes
- Fonts that are not installed fall back to Inter, and the report lists them. Install the font and run the plugin again.
- On a free Starter plan a collection may not accept a second mode. The plugin then imports Light only and says so. Upgrade, then run it again to add Dark.
- Older zips that hold one `tokens.json` still import: one collection, shadows, text styles at size 16 and icons. Export again for the full set.
- The plugin makes no network requests and reads only the zip you choose.
- Status: tested in Node against a strict stand-in of the Figma Plugin API (dynamic-page loading, scopes, bindings, layout, text, effect and SVG rules) with real exports, every checkbox combination and 150+ real icons. Figma Desktop has run the earlier version end to end.
