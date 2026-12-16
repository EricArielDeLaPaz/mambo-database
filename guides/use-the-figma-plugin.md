---
id: use-the-figma-plugin
title: Add your design system to Figma with the plugin
summary: Export your system from the Design Systems tab and let the Mambo Database Importer plugin add its variables, shadow and text styles, icons and a color overview to a Figma file, while the same zip still serves your AI assistant and your website build.
topic: Setup
level: Beginner
order: 16
---

> **New.** The plugin has been tested against a strict stand-in of the Figma plugin API and real exports from this site, but not yet inside Figma itself. If a step fails, tell us what you saw.

The Design Systems tab can export **Everything (.zip)**. The zip holds Figma variable files, CSS and TypeScript tokens, an `ai` folder, your icons and your components. The **Mambo Database Importer** plugin reads that same zip and builds the Figma side for you: variables with Light and Dark modes, text and shadow styles, ten ready-to-use component sets bound to those variables, your icons and a color overview.

## Two ways to get there
1. **One step with the plugin.** Run the plugin on the zip. It creates the `Primitives`, `Semantic` and `Component` collections and everything else.
2. **Native import, then the plugin.** Drag the files from the zip's `figma` folder into Figma's Variables panel first (collections named exactly Primitives, Semantic and Component), then run the plugin. It reuses those collections by name and adds the styles, icons, the ten component sets and the overview. Variable import needs a paid Figma plan; the plugin route may also need one for the Dark mode.

## What you need
- The **Figma desktop app**. Importing a plugin from a file is a desktop feature.[^1]
- A design system with at least some colors in the Design Systems tab.
- The plugin zip: [download it here](https://ericarieldelapaz.github.io/mambo-database/figma-plugin.zip). Unzip it.

## Install it once
1. Open any design file in the Figma desktop app.
2. Open the Figma menu, choose **Plugins**, then under **Development** choose **Import new plugin from manifest...**.[^1]
3. Pick `manifest.json` from the unzipped plugin folder.

## Use it each time
1. In Mambo Database, open your system, then **Export**, then **Everything (.zip)**.
2. In Figma, run **Mambo Database Importer** and choose the zip.
3. The plugin lists what it found: variable counts, text and shadow styles, the ten component sets and icons. Every box starts ticked. Untick anything you do not want.
4. Press **Add to this Figma file**. A report lists what was built and any notices.

## What you get in Figma
- Three variable collections: `Primitives` (one mode), `Semantic` and `Component` (Light and Dark). Semantic variables link to Primitives and Component variables link to Semantic, so changing a primitive flows through everything.
- Text styles `typography/*` and effect styles `shadow/*`.
- A `Components` page with Button, Input, Select, Checkbox, Card, Badge, Alert, Dialog, Tabs and Navbar as component sets, plus a Light frame and a Dark frame showing live instances side by side.
- Icon components named `icons/*` on an `Icons` page.
- An `Overview` page with Light and Dark color swatches.

Run it again after you change your system. Variables and styles with the same name are updated, and the generated Components, Icons and Overview sections are replaced rather than duplicated.

## Fonts and plans
If a font is not installed on your computer, the plugin uses Inter and tells you. Install the font, then run the plugin again. If your Figma plan allows one mode per collection, the plugin imports Light and tells you that Dark was skipped.

## The rest of the zip is not wasted
Keep the zip. The `figma` folder and `code/tokens.css` are what an AI assistant or your website build should read. See [Setting up the AI skills](#/guide/setting-up-the-skills) for the assistant route.

[^1]: Install and run a development plugin (import from a manifest, desktop app only) - Figma Help Center. https://help.figma.com/hc/en-us/articles/360042786733 . Accessed 2026-12-02.
