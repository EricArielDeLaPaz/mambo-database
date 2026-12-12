---
id: spacing-and-grids
title: Spacing, the 4-point scale and grouping
summary: Why interfaces use steady spacing steps like 4, 8, 12 and 16, how to use space to group things, and the spacing mistakes that make a design feel off.
topic: Layout
level: Beginner
order: 22
---

Most of what makes a design feel calm or messy is space. You can often fix a crowded screen by changing spacing alone, without touching colors or fonts.

## Use a small set of steps

Pick a short list of spacing values and use only those. Android's layout guidance recommends a baseline grid of 4 and 8: an 8 dp grid for layout, components and spacing, and a 4 dp grid for smaller things such as icons and details inside components[^1]. The stated benefit is consistent spacing and alignment across the interface[^1].

A practical scale built on 4 looks like this:

| Step | Typical use |
| --- | --- |
| 4 | The gap between an icon and its label, or between tightly related lines. |
| 8 | The gap between small related items, such as chips. |
| 12 | Inner padding of compact controls, and gaps in dense lists. |
| 16 | Standard padding and the gap between fields. |
| 20 | Slightly roomier padding in cards. |
| 24 | The gap between groups, and generous card padding. |
| 32 | The gap between sections. |

Values like 13, 18 or 22 look close to the scale but are not on it. Used together they produce spacing that feels slightly wrong, and nothing lines up with the rest of a system. The Arcade has a Spacing Sense round for exactly this.

## Use space to group

The Law of Proximity says that objects that are near each other tend to be grouped together[^2]. That means the gaps you choose are a message:

- Put a label **closer** to its own field than to the field above.
- Put a price **closer** to its product name than to the next product.
- Use a **bigger** gap between groups than inside them.

A reliable rule: the space inside a group is smaller than the space between groups. If every gap is the same, nothing looks grouped and the page reads as one long list.

## Keep rhythm

Steady gaps give a layout a rhythm that the eye can follow. When gaps jump around, for example 4, then 20, then 6, the design looks uneven even if each piece is fine. Choose one gap for one job and repeat it.

## Common mistakes

1. **Cramped padding.** Text that nearly touches the edge of its container looks anxious. Give it at least 12 or 16.
2. **Too many different gaps.** If you use eight values between 5 and 30, nobody can tell which are meant to differ.
3. **Equal spacing everywhere.** It removes grouping.
4. **Spacing off the scale.** Use your steps, so engineers can match them with tokens.
5. **Touch targets that are too close.** Give small tappable things room so a thumb does not hit the wrong one.

## Spacing as tokens

In a design system, each step becomes a **token** with a name, such as `space-4` for 16 pixels. Designers and engineers then use the name rather than a number, and changing the scale in one place updates everything.

[^1]: Grids and units, Android Developers. https://developer.android.com/design/ui/mobile/guides/layout-and-content/grids-and-units . Accessed 2026-12-11.
[^2]: Law of Proximity, Laws of UX. https://lawsofux.com/index.md . Accessed 2026-12-11.
