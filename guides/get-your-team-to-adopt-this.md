---
id: get-your-team-to-adopt-this
title: Get your design team to adopt this database
summary: A practical plan for trying Mambo Database on one small project, showing a design team the benefit, answering common objections, and settling who owns the system so it stays consistent as you iterate quickly.
topic: Hand-off
level: Intermediate
order: 17
---

A design team rarely adopts a tool because someone says it is good. It adopts a tool after a small, safe trial shows it saves time. This guide gives you a plan for that trial. It uses only what this site does, and it makes no promises about numbers you have not measured yourself.

## What problem you are solving
Name the pain in your team's own words before you mention the tool. Common ones:
- The same button is a slightly different blue in three places.
- Contrast problems are found late, by an engineer or an accessibility review, not while designing.
- A new teammate needs days to learn which colors, fonts and icons are the right ones.
- Handing a design to engineers means rewriting the same values by hand.

Pick the one or two your team already complains about. Your pitch is a fix for those, not a list of features.

## What the tool offers for each problem
- **Inconsistent values.** The Design Systems tab holds one set of colors, fonts, spacing, corner radius and shadows. Exports (tokens, CSS variables, a summary) all come from that one set.
- **Late contrast findings.** Each color shows its contrast against the backgrounds it is used on, and offers a fix only where a fix makes sense: a call-to-action color against a background, never one call-to-action color against another.
- **Slow onboarding.** The summary and the components in the zip show a newcomer what the system contains.
- **Hand-off.** The export includes design tokens for Figma, `code/tokens.css` and ready-made component HTML. The [Figma plugin](#/guide/use-the-figma-plugin) builds the Figma side from the same zip, and the [AI skills](#/guide/setting-up-the-skills) can use it too.

## Run a one-week trial
1. **Pick one small, real project.** A single feature or a small site, not the whole product.
2. **Build the system in the tab.** One person sets colors, fonts, spacing and shadows. Fix any contrast issues it shows.
3. **Export and import.** Export the zip and add it to Figma with the plugin. Give the zip to an engineer, or an AI assistant, to build from.
4. **Write down what you measure.** For example: how long setup took, how many contrast issues were caught before hand-off, how many questions engineers asked about values. Use your own numbers, not ours.
5. **Show the result.** A ten-minute demo of the real project beats a slide deck.

## Answer the common objections
- **We already have a design system.** Use this to check it, not replace it. Enter your current colors and see whether the contrast and role checks find anything. If they find nothing, you have lost an hour and gained confidence.
- **Another tool to maintain.** The trial does not require anyone to switch. The export is plain files, so the work is not locked in.
- **Our brand colors are fixed.** The tool suggests fixes; your team decides. A suggestion you reject costs nothing.
- **Security and data.** The system you build is stored in your own browser. Ask your security team about anything beyond that, and check the site's own notes before you promise a specific answer.
- **It is not our process.** Ask which step in your process it replaces or supports. If the answer is none, the trial should end.

## Settle ownership before you scale
Consistency comes from people, not from a file. Decide:
- **Who approves a change** to a color, font or spacing value. One owner or a small group, not everyone.
- **Where the source of truth lives.** If it is the exported zip or tokens file, say where it is stored and who updates it.
- **How a change travels.** For example: change in the tab, re-export, re-run the plugin, tell engineers what changed.
- **When you review it.** A short monthly check keeps drift small.

## Ask for the right approval
Ask for something small and reversible: "Let us use this on project X for one week and report back." A narrow request is easy to approve. If the trial helps, the results make the next request for you.

## Rapid iteration without drifting
Fast iteration and consistency pull against each other when every change is a negotiation. A shared system turns most changes into a single edit in one place that flows to Figma, code and your AI assistant. Keep the habit small: change the system first, then the screens.
