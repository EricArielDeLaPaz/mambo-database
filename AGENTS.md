# Mambo Database: AGENTS.md

An open library of UI components, color sets, typefaces, documentation links and browser extensions, plus a Design Systems tool that exports Figma variables, CSS and an AI handoff pack. Plain JavaScript, no dependencies, Node 18 or newer. Older dated notes are in `docs/session-log.md`.

## Entries
One JSON file per entry under `entries/`: `components/`, `colors/`, `typography/`, `documents/`, `extensions/`. Guides are Markdown in `guides/*.md` with front matter (`id`, `title`, `summary`, `topic`, `level`, `order`).

Components follow `schema/component.schema.json`.
- Required: `id`, `type`, `name`, `category`, `summary`, `anatomy`, `variants`, `whenToUse`, `whenNotToUse`, `accessibility`, `code`.
- Optional: `level`, `platforms`, `alternatives`, `tokens`, `related`. Entries also use `industries`, `states`, `os`, `interactive`; the schema does not list them.
- `platforms` values in practice are `desktop-web`, `desktop-app`, `tablet`, `mobile-web`, `ios`, `android` (the `PLAT` keys in `site-src/core.js`). Do not "fix" entries to match the schema enum without asking.
- `code` holds `html`, `css`, optional `js` and `frame`. Component CSS keeps plain values on purpose: the build and the exports map the neutral palette to system variables (`site-src/tokenmap.js`).

Color sets list `roles` and `pairs`. The build computes each pair's ratio.

## Commands
| Command | What it does |
|---|---|
| `node scripts/build.js` | Validates entries, then generates `dist/` (site, `llms.txt`, `data/library.json`, per-entry Markdown, six skills). |
| `node scripts/verify-exports.js` | Checks the Design Systems exports and the contrast math. Run it after changing `site-src/store.js`, `core.js`, `tokenmap.js` or `scripts/build.js`. |
| `node --test scripts/feed.test.mjs` | Feed script tests. |
| `node evals/run-script-tests.js` and `node evals/lint-skills.js` | Skill script checks and skill lint. Run after `build.js`. |

What the build enforces: it exits with an error for a duplicate entry, a component missing a required field, or a component summary over 240 characters. It computes color-set contrast but does not fail on it. Export contrast and structure are enforced by `scripts/verify-exports.js` and shown to people in the Design Systems readiness panel.

## Layout
- `site-src/*.js` are concatenated by `build.js` into one page, so top-level names are shared globals. Check for a name clash before adding one.
- `store.js`: system data, the token model, Figma, CSS, Tailwind and TypeScript exporters, the WCAG pair validator, the `ai/` handoff pack. `systems.js`: the Design Systems tab. `tokenmap.js`: component CSS to variables.
- `skills/*` are the sources for the skills. `build.js` adds shared files and data. `figma-plugin/` is the optional Figma importer.

## Rules
- Contrast: the sRGB cut-off is `0.04045` and ratios are cut off at 2 decimals with `fmtRatio()`, never `toFixed(2)` on a raw ratio (4.496 is 4.49 and fails 4.5). Copies live in `site-src/core.js`, `site-src/tools2.js`, `scripts/build.js`, `skills/create-design-system/scripts/contrast.js` and `skills/design-system-audit/scripts/audit.js`. Change all of them together. Text needs 4.5:1, UI parts 3:1.
- Site UI: 4-point spacing (4, 8, 12, 16, 20, 24, 32), buttons, tabs and chips at least 44px tall, visible `:focus-visible`, never color alone for meaning, works in light and dark. No ellipsis in a button label or tooltip. Audit each route at 1280px and 390px before pushing.
- Copy: no em-dashes and no emojis in UI labels, docs, skills or generated files.
- Guides: cite figures only from a matching `research/*-verify.md`. `site-src/guides.js` renders `##` and `###`, paragraphs, lists, tables, code, quotes, bold, inline code and links; no single-asterisk italics.
- Stored systems: `localStorage` key `mambo-database.systems.v2`. Old saves must keep loading; add fields with safe defaults, never rename keys.
- Figma exports: W3C design tokens 2025.10, three collections named `Primitives`, `Semantic`, `Component`, with Light and Dark parity. Names are 1:1 with `code/tokens.css`.
- Ask before changing the component schema, adding a component that changes the token structure, changing build behavior, or reorganizing the data model.
- Do not edit `EricArielDeLaPaz.github.io/case-studies/devtective.html`.

## Reading the data as an agent
Start with `dist/llms.txt` for the index and `dist/data/library.json` for everything in one file. `dist/entries/**/*.md` has one readable file per entry. Filter color sets by their computed `contrast`, then merge the roles you need.
