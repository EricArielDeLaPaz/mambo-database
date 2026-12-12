---
id: component-states
title: Component states and what every control needs
summary: The states a button, field, checkbox or tab can be in (default, hover, focus, pressed, disabled, loading, selected, error, filled) and how to design each one so it is clear and accessible.
topic: Components
level: Beginner
order: 19
---

A **state** is how a component looks and behaves at one moment. A button is not one picture. It is a small set of pictures, one for each thing that can happen to it. If you design only the resting picture, engineers have to guess the rest, and people using a keyboard or a screen reader are the first to notice.

## The states

| State | What is happening | How to show it |
| --- | --- | --- |
| Default | Nothing is happening yet. | The resting look. Every other state is measured against it. |
| Hover | A pointer is over it. | A small change, such as a slightly darker fill, that says "you can use this". |
| Focus | Keyboard focus is on it. | A clear ring or outline around the control. |
| Pressed | It is being pressed right now. | Usually a little darker or lower than hover. |
| Disabled | It is not available right now. | Muted colors, and no response to clicks or focus. |
| Loading | Work is in progress. | A spinner or progress, and a block on repeat presses. |
| Selected | It is the current choice. | A check, a line, a fill or a weight change, not only color. |
| Error | Something is wrong. | Text and an icon, plus a color. |
| Filled | It holds a value the person entered. | Show the value in full-strength text. |

Not every component uses every state. A button needs default, hover, focus, pressed, disabled and loading. A text field needs default, hover, focus, filled, error and disabled. A checkbox, toggle and tab need a selected state. When you document a component, list which states it supports and draw each one.

## Hover is a bonus, not a plan

Hover only exists for pointers. On touch screens the hover state is described as problematic: depending on the browser it might never match, might match only briefly after a touch, or might stay matched until the next touch[^1]. Never hide information or controls behind hover, and make sure everything works without it.

## Focus must be visible

Anyone who uses a keyboard has to see which element has focus. WCAG 2.4.7, Focus Visible, requires that any keyboard operable interface has a mode where the focus indicator is visible[^2]. Browsers can draw focus only when it is useful: the `:focus-visible` rule applies while an element has focus and the browser decides the focus should be made evident, which is why a mouse click on a button usually shows no ring but a Tab key press does[^3].

Draw the ring so it stands out from the surface behind it. WCAG 1.4.11 asks that the visual information needed to show a state, including a focus indicator, has at least 3:1 contrast against the adjacent colors[^4].

## Disabled is special

A disabled control cannot be activated or take focus[^5]. WCAG treats inactive components as exempt from the 3:1 contrast rule[^4], but that is not a reason to make them unreadable. People still need to read the label, so keep the text legible and tell them why the control is unavailable, for example with a note beside it.

## Never use color alone

WCAG 1.4.1 says color must not be the only visual way to convey information, indicate an action or distinguish an element[^6]. This matters most for two states:

- **Selected.** Pair the color with a check mark, an underline, a filled shape or a change in weight.
- **Error.** Pair the red with an icon and a text message that says what is wrong and how to fix it.

## A checklist

1. List the states the component needs, then draw each one.
2. Check that each state differs from the others in more than a tiny shade.
3. Check that focus is visible and has at least 3:1 contrast with its surroundings.
4. Check that selected and error do not depend on color alone.
5. Check that nothing important lives only in the hover state.

The Arcade has a Component States Bingo, State Detective and Missing State round to practice this.

[^1]: :hover, MDN Web Docs (via w3cub mirror). https://docs.w3cub.com/css/:hover . Accessed 2026-12-11.
[^2]: Understanding SC 2.4.7 Focus Visible (Level AA), W3C WAI. https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html . Accessed 2026-12-11.
[^3]: :focus-visible, MDN Web Docs (Mozilla). https://developer.mozilla.org/docs/Web/CSS/:focus-visible . Accessed 2026-12-11.
[^4]: Understanding SC 1.4.11 Non-text Contrast, W3C WAI. https://w3.org/WAI/WCAG22/Understanding/non-text-contrast . Accessed 2026-12-11.
[^5]: :disabled, MDN Web Docs (Mozilla). https://developer.mozilla.org/en-US/docs/Web/CSS/%3Adisabled . Accessed 2026-12-11.
[^6]: Understanding SC 1.4.1 Use of Color (Level A), W3C WAI. https://w3.org/WAI/WCAG22/Understanding/use-of-color.html . Accessed 2026-12-11.
