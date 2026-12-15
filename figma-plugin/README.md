# Mambo Database Importer (Figma plugin)

Adds a design system exported from Mambo Database to the open Figma file.

## Use it
1. In Mambo Database, open Design systems, then Export, then Everything (.zip).
2. In the Figma desktop app: Figma menu, Plugins, Development, Import new plugin from manifest..., and pick `manifest.json` from this folder. You do this once.
3. Run Plugins, Development, Mambo Database Importer. Choose the zip. Press Add to this Figma file.

## What it adds
- One variable collection named after your system: `color/*` (color, Light values of your own colors), `spacing/base`, `radius/*` (number). For Light and Dark modes and the full token set, import the files in the zip's `figma/` folder with Figma's own variable import.
- Effect styles `shadow/*` from your shadows.
- Text styles, one per font and weight. Tokens do not carry sizes, so size is set to 16.
- Components `icons/*` from the icons in the zip.
- A frame on the current page showing every color.

Running it again updates variables and styles with the same names. Icons are added again as new components.

## Notes
- Fonts that are not installed fall back to Inter, and the plugin reports which.
- Component HTML files in the zip are for developers and AI assistants. The plugin does not import them.
- The plugin makes no network requests and reads only the zip you choose.
- Status: new, and tested only against a stand-in of the Figma API and real zips from the site. Not yet tested inside Figma itself.
