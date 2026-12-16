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
- **Core components:** a `Components` page with Button, Input, Select, Checkbox, Card, Badge, Alert, Dialog, Tabs and Navbar as component sets. Every variant uses Auto Layout. Fills, strokes, corner radii, padding, gaps and minimum sizes are bound to variables. A Light frame and a Dark frame hold live instances so you can see both modes side by side. Running the plugin again replaces the generated section instead of adding a second copy.
- **Icons:** `icons/*` components on an `Icons` page, replaced on each run.
- **Color and theme overview:** an `Overview` page with Light and Dark swatches side by side.

## Notes
- Fonts that are not installed fall back to Inter, and the report lists them. Install the font and run the plugin again.
- On a free Starter plan a collection may not accept a second mode. The plugin then imports Light only and says so. Upgrade, then run it again to add Dark.
- Older zips that hold one `tokens.json` still import: one collection, shadows, text styles at size 16 and icons. Export again for the full set.
- The plugin makes no network requests and reads only the zip you choose.
- Status: tested in Node against a strict stand-in of the Figma Plugin API and real exports from the site. Not yet tested inside Figma itself.
