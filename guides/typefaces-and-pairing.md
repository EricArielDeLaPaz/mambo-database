---
id: typefaces-and-pairing
title: Typefaces, families and font pairing
summary: What a typeface is, how families and weights work, the main categories, and a simple method for choosing fonts that pair well.
topic: Typography
level: Beginner
order: 18
---

A **typeface** is a design: its shapes, proportions and personality. A **font** is one specific version of it, such as Inter Bold at 16px. People use the words interchangeably, but the difference helps when you read a font library: you pick the typeface, then choose which fonts (weights and styles) to load.

## Families, weights and styles

A **type family** groups related fonts that share one design. Most families include several **weights**, from thin (100) through regular (400) and bold (700) to black (900), and often italic versions. Some are **variable fonts**: one file that holds a whole range of weights, so you can use 450 or 650 as easily as 400 or 700.

Every weight you load costs download time, so most interfaces need only three or four: regular for text, a medium or semibold for labels, and bold for headings.

## The main categories

- **Sans-serif** has no small strokes on the ends of letters. It is clean and neutral, and the default for interfaces.
- **Serif** has small strokes (serifs) on the ends of letters. It feels traditional, editorial or warm, and works well for long reading.
- **Monospace** gives every character the same width. It suits code, data and numbers that must line up.
- **Display** faces are made for large sizes and strong personality. They are tiring in paragraphs.
- **Handwriting and script** faces imitate pens and brushes. Use them rarely, in short phrases.

CSS also has built-in generic families (serif, sans-serif, monospace and others) that the browser maps to a font on the device. Always end a font list with one so text still looks reasonable while your chosen font loads[^1].

## Why some fonts pair well

Pairing works when two fonts have a clear job each and a clear difference between them. Three ideas cover most cases.

1. **Contrast in role.** One font leads (headlines) and one supports (body text). If both try to be the star, the page feels busy.
2. **Contrast, not conflict.** Two fonts that are almost the same, such as two similar sans-serifs, look like a mistake. Pair a clear difference, such as a serif headline with a sans-serif body, or a geometric sans with a humanist one.
3. **Something in common.** Matching proportions, a similar x-height (the height of lowercase letters) or a shared mood helps two different fonts feel related.

Pairs that usually fail:

- Two fonts of the same category with small differences.
- Two decorative fonts that compete for attention.
- A decorative or monospace face used for long paragraphs.
- More than two or three families on one page.

## A simple method

1. Choose the body font first. It does the most work, so it must be easy to read at 16px and have the weights you need.
2. Choose one contrasting font for headlines, or use the same family in a heavier weight. One family in several weights is always a safe answer.
3. Set both in a real layout with real text, not a specimen line. Check line height, line length and contrast.
4. Test small sizes and bold weights. Some fonts fall apart at 12px.
5. Keep the choice in your design system as named styles, so it stays consistent.

Readability also depends on spacing. WCAG asks that text remain usable when people increase line height, paragraph spacing, letter spacing and word spacing[^2], so avoid layouts that break when text gets bigger or looser.

## Use the library

The Mambo typeface entries list recommended pairings with a short reason for each, so you can apply the same logic in your own work.

[^1]: font-family — MDN Web Docs (Mozilla). https://developer.mozilla.org/en-US/docs/Web/CSS/font-family . Accessed 2026-12-08.
[^2]: Understanding Success Criterion 1.4.12: Text Spacing — W3C Web Accessibility Initiative. https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html . Accessed 2026-12-08.
