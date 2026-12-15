---
id: use-the-figma-plugin
title: Add your design system to Figma with the plugin
summary: Export your system from the Design Systems tab and let the Mambo Database Importer plugin add its variables, shadow and text styles, icons and a color overview to a Figma file, while the same zip still serves your AI assistant and your website build.
topic: Setup
level: Beginner
order: 16
---

> **New.** The plugin has been tested against a stand-in of the Figma plugin API and real exports from this site, but not yet inside Figma itself. If a step fails, tell us what you saw.

The Design Systems tab can export **Everything (.zip)**. The zip holds your tokens, CSS variables, a summary, your icons and your components. The **Mambo Database Importer** plugin reads that same zip and builds the Figma side for you, so you do not retype colors or draw icons again.

## What you need
- The **Figma desktop app**. Importing a plugin from a file is a desktop feature.[^1]
- A design system with at least some colors in the Design Systems tab.
- The plugin zip: [download it here](https://ericarieldelapaz.github.io/mambo-database/figma-plugin.zip). Unzip it.

## Install it once
1. Open any design file in the Figma desktop app.
2. Open the Figma menu, choose **Plugins**, then under **Development** choose **Import new plugin from manifest...**.[^1]
3. Pick `manifest.json` from the unzipped plugin folder.
4. The plugin now appears under Plugins, then Development.

## Use it each time
1. In Mambo Database, open your system, then **Export**, then **Everything (.zip)**.
2. In Figma, run **Mambo Database Importer**.
3. Choose the zip. The plugin lists what it found, such as colors, fonts, shadows and icons.
4. Press **Add to this Figma file**.

## What you get in Figma
- A variable collection named after your system: `color/*` for colors, `spacing/base`, and `radius/*` for corner radii.
- Effect styles named `shadow/*`.
- Text styles, one per font and weight. The tokens do not carry sizes, so every style starts at 16. Set your real sizes afterward.
- Icon components named `icons/*`.
- A frame on the current page that shows every color with its hex code.

Run it again after you change your system. Variables and styles with the same name are updated. Icons are added again as new components, so delete the old ones first.

## Fonts
If a font is not installed on your computer, the plugin uses Inter and tells you. Install the font, then run the plugin again.

## The rest of the zip is not wasted
Keep the zip. The `figma` folder and `code/tokens.css` are what an AI assistant or your website build should read, and the `components` folder holds ready-made HTML for the components you chose. The plugin does not import those. See [Setting up the AI skills](#/guide/setting-up-the-skills) for the assistant route, which you can still use instead of, or alongside, the plugin.

[^1]: Install and run a development plugin (import from a manifest, desktop app only) — Figma Help Center. https://help.figma.com/hc/en-us/articles/360042786733 . Accessed 2026-12-02.
