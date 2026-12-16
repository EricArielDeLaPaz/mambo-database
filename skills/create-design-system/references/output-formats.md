# Step 6: document and export

Contents: files, figma/ token files, code/, ai/, README, component briefs, Figma handoff, closing message.

Documentation is the point: it is how an AI (or a new teammate) remembers what each thing is for. Write every description in plain words and keep each one short.

## Files
The folder matches what the Mambo site's Design Systems tab exports, so the two can be swapped.
```
design-system/
  README.md  progress.md
  figma/01-primitives.tokens.json  02-semantic-light.tokens.json  02-semantic-dark.tokens.json
        03-component-light.tokens.json  03-component-dark.tokens.json  04-composite-styles.tokens.json
  code/tokens.css  tokens.ts  tailwind-theme.css
  ai/AGENTS.md  component-manifest.json  figma.config.json  Button.figma.ts  FIGMA_SETUP_CHECKLIST.md
  components/<id>.md
```
Shortcut: if the person pastes the colors, type and spacing into the site's Design Systems tab, Export, Everything (.zip) writes `figma/`, `code/` and `ai/` and checks them. Otherwise write them by hand with the rules below.

## figma/ token files (W3C design tokens 2025.10, imported natively by Figma Variables)
Three tiers, one Figma collection each. Collection names are exact and case-sensitive.
1. **Primitives** (`01`, one mode named Value): raw values only. Colors, ramps, space, radius, border width, font family, size, line height, weight, duration, z, breakpoints. Each carries `com.figma.hiddenFromPublishing: true`.
2. **Semantic** (`02-...-light` and `-dark`, modes Light and Dark): meaning. `color/surface/canvas`, `color/text/primary`, `color/border/default`, `color/action/primary/default`, `color/feedback/danger/text`, `focus-ring/color`, `target/min-aa`. Colors alias a Primitive.
3. **Component** (`03-...-light` and `-dark`): `button/primary/bg-default`, `input/border-error`. Each aliases a Semantic variable, never a Primitive or a hex.

Value shapes (anything else is rejected or ignored by Figma):
- color: `{ "colorSpace": "srgb", "components": [r, g, b], "alpha": 1, "hex": "#1d4ed8" }`, components 0 to 1. No bare hex strings, `rgba()` or oklch.
- dimension: `{ "value": 16, "unit": "px" }`. Never rem or %. duration: `{ "value": 0.2, "unit": "s" }`, never ms.
- fontFamily: one string, no stack. fontWeight and other numbers: a scalar, never an array. A boolean is a number with `"com.figma.type": "boolean"` in `$extensions`.
- Shadows, gradients, easing and typography styles are composite types. They go only in `04-composite-styles.tokens.json`, never in `01` to `03`.

Every token has `$extensions`:
- `com.figma.scopes`: a non-empty list such as `["TEXT_FILL"]`. Use `["ALL_SCOPES"]` when unsure, never `[]`.
- `com.figma.codeSyntax`: `{ "WEB": "var(--color-text-primary)" }`. The name must exist in `code/tokens.css`.
- Cross-collection alias: `com.figma.aliasData` with `targetVariableName` (slashes) and `targetVariableSetName`, plus the resolved value in `$value` as a fallback.
- Each file root has `com.figma.modeName` (`Value`, `Light` or `Dark`).

Rules: Light and Dark files have identical keys and `$type`s. No two tokens may normalize to the same slash path. Naming is 1:1: `color/text/primary` in Figma is `--color-text-primary` in CSS.

## code/
`tokens.css` declares every variable: primitives on `:root`, semantic and component values under `:root, [data-theme="light"]` and `[data-theme="dark"]`. `tokens.ts` exports the same names for TypeScript. `tailwind-theme.css` maps them for Tailwind v4. Components use only these variables, never a hex.

## ai/
- `AGENTS.md`: short rules. Use the variables, no hex, spacing in multiples of 4px, semantic HTML, visible focus, 4.5:1 text and 3:1 UI. It states the Figma MCP slice workflow: `get_metadata` to list nodes, `get_design_context` on one small selection at a time, then `get_screenshot` to compare.
- `component-manifest.json`: for Button, Input, Select, Checkbox, Card, Badge, Alert, Dialog, Tabs, Navbar and each added component: Figma name, code name, variant props, states and token bindings.
- `Button.figma.ts` and `figma.config.json`: Code Connect v2.1+ template files. Use `.figma.ts` with `figma.code`, never `.figma.tsx` or `figma.connect()`. Config goes under `"codeConnect"`.
- `FIGMA_SETUP_CHECKLIST.md`: import Primitives, then Semantic, then Component by drag and drop; Auto Layout; semantic layer names; Dev Mode annotations; Code Connect by UI or CLI.

## README.md
1. One paragraph: what the system is for, who uses it, platforms, themes. Platform keys are `desktop-web`, `desktop-app`, `tablet`, `mobile-web`, `ios`, `android`.
2. Colors: a table with name, role, light hex, dark hex, what it is for.
3. Contrast report: role-aware pairs in Light and Dark, from `node scripts/contrast.js`. Text 4.5:1 (7:1 is AAA), UI parts 3:1. Ratios are cut off at 2 decimals, so 4.496 is 4.49 and fails.
4. Type: families, weights, the scale table, line heights.
5. Foundations: spacing scale, radius, elevation, motion.
6. Components: a list linking to each `components/<id>.md`.
7. Icons: the set, its license and where the notice is kept.
8. Decisions and assumptions: each choice with one line of why; anything not verified.
9. How to use this with AI: "Use tokens by name, not by hex. Read `ai/AGENTS.md` and `components/<id>.md` before building."

## components/<id>.md (from `scripts/brief.js`)
```
# <Name>
For: <one sentence>
Use when: ... | Do not use when: ... (use <alternative> instead)
Variants: ... | States: default, focus, ...
Tokens: <system token names>
Accessibility: role, keyboard, focus
```
Map the entry's token names to this system's roles: `color.primary` -> Primary; `color.primary-text` -> Inverse text; `color.text.primary` -> Text; `color.text.secondary` -> Text secondary; `color.text.danger` and `color.danger` -> Danger; `color.surface.default` -> Background; `color.surface.subtle`, `color.surface.raised`, `color.surface.container` -> Surface; `color.surface.overlay` -> Surface; `color.surface.inverse` -> Text (inverse use); `color.border.default` and `color.border.strong` -> Border; `color.scrim` -> Overlay; `color.link` -> Link; `color.accent` -> Accent; `color.success`, `color.warning` -> Success, Warning; `radius.*` -> radius sizes; `space.N` -> N x 4px; `shadow.*` -> elevation levels; `motion.*` -> motion durations. If a token has no mapping, say so and propose one.
The library CSS in `entries/components/<id>.md` already uses these variables with the original value as a fallback, for example `var(--color-text-primary, #0a0a0a)`. Keep the variables and drop nothing.

## Figma handoff (when the person will build it in Figma)
- Import the `figma/` files as three collections named Primitives, Semantic and Component (see `ai/FIGMA_SETUP_CHECKLIST.md`).
- One component set per component, named like the entry, with variant properties `State` and `Style`. Use the entry's "Figma handoff", "States" and "Static frame" sections. Bind fills, strokes and radius to Component variables.
- Write each variable's and component's description from the same text as the README.

## Closing message
Use the shared closing shape. Name the files created, the first thing to check, and that the site's Design Systems tab shows a readiness panel for count and contrast problems if the colors are pasted in.
