---
id: hex-colors-explained
title: How hex colors work
summary: Read a hex code like #1D4ED8 at a glance: what the digits mean, how the three pairs map to red, green and blue, the short forms, and how to nudge a color lighter or darker.
topic: Color
level: Beginner
order: 21
---

A **hex color** is a way to write a color as text. It is a hash sign followed by letters and numbers, like `#1D4ED8`. It looks like a code, but it has a simple structure once you know where to look.

## The pieces

In CSS, a hex color is a `#` followed by 3, 4, 6 or 8 hexadecimal digits[^1]. The six-digit form is the one you will use most:

`#RRGGBB`

The six digits are three pairs. The first pair is **red**, the second is **green**, the third is **blue**. Each pair says how much of that light is on.

## Reading the digits

Hexadecimal counts in sixteens instead of tens. The digits are 0 to 9, then A to F, where A is 10 and F is 15. Letters are case-insensitive, so `#00ff00` and `#00FF00` are the same color[^1].

A pair of digits gives 16 times 16, which is 256 possible values, from `00` (none) to `FF` (full, which is 255 in decimal). To convert a pair, multiply the first digit by 16 and add the second.

Here is `#1D4ED8` taken apart:

| Pair | Channel | Working | Decimal |
| --- | --- | --- | --- |
| `1D` | Red | 1 × 16 + 13 | 29 |
| `4E` | Green | 4 × 16 + 14 | 78 |
| `D8` | Blue | 13 × 16 + 8 | 216 |

So `#1D4ED8` is the same as `rgb(29, 78, 216)`: very little red, some green and a lot of blue, which makes a strong blue.

## Quick reading tricks

- `#000000` is no light at all, which is black. `#FFFFFF` is every channel at full, which is white.
- When all three pairs are equal, the color is a gray, such as `#808080`. Higher pairs are lighter grays.
- A high first pair with low others leans red, for example `#FF0000`. A high middle pair leans green. A high last pair leans blue.
- The larger the pairs overall, the lighter the color. The smaller, the darker.

## Short forms and transparency

Some hex codes are shorter or longer than six digits[^1]:

| Form | Example | Meaning |
| --- | --- | --- |
| `#RGB` | `#f09` | Each digit is doubled, so this is `#ff0099`. |
| `#RRGGBB` | `#ff0099` | The standard form. |
| `#RGBA` | `#f09a` | The short form plus an alpha digit, so this is `#ff0099aa`. |
| `#RRGGBBAA` | `#ff0099aa` | The standard form plus an alpha pair. |

**Alpha** is transparency. `00` is fully transparent and `FF` is fully opaque[^1]. `aa` is 170 out of 255, about two thirds opaque.

## Making a color lighter or darker

To go lighter, raise all three pairs by the same amount. To go darker, lower them. Changing only one pair changes the hue as well. When you want precise control, such as keeping the same hue and only changing how light it is, HSL is easier to think in. The Color formats guide compares HEX, RGB, HSL, HSB and CMYK.

## Hex and contrast

The same three numbers feed the contrast calculation that decides whether text is readable. Two colors that look different can still have too little contrast, so always check pairs of text and background with a contrast checker. The Contrast and WCAG guide explains the ratios, and the Arcade has Hex Hunter and Contrast Guesser rounds to build your feel for both.

[^1]: hex-color, MDN Web Docs (Mozilla). https://developer.mozilla.org/en-US/docs/Web/CSS/hex-color . Accessed 2026-12-11.
