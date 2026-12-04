# Design a color system around decisions

Start with a real collision. Mic 2 is selected, its last peak clipped, and keyboard focus has reached Reset. Which information disappears when each feature paints a background? Give the row, warning, and focused control independent visual properties.

![The same selected Mic 2 row in light and dark appearances, with a labeled clip warning and a focus ring around Reset](../assets/appearance/themes.webp)

## Assign colors to pairs

| Decision | Role in the example | What to check |
| --- | --- | --- |
| Which channel am I editing? | A selected surface spans one complete row. Its channel name gains weight. | Adjacent rows, alternating stripes, selection without focus, and an inactive window. |
| What needs intervention? | A triangle and the word Clip identify a held overload. Amber marks the warning locally. | Can an operator distinguish the warning from an ordinary amber channel tag in monochrome? Does acknowledging the warning clear only the held event? |
| What will Space activate? | A ring follows Reset inside the selected row. | Trace the ring around every edge, including against the selected fill and near clipped scroll boundaries. |
| What belongs to the product? | Reserve a brand accent for a small number of recurring identity or action cues. | Place the most important fault beside the primary action. Which draws the eye first? Is that appropriate during a fault? |

Define foreground and background together. In this fixture warning text uses **#873A00 on #D8EAFA** in light appearance (6.48:1) and **#FFBF83 on #344C60** in dark appearance (5.55:1). Reusing the light foreground in the dark row loses the intended separation. Keep component references semantic, e.g. warning text on selected surface. Store actual pairs alongside supported appearances so a theme change can be tested without searching every widget.

For web content, WCAG 2.2 SC 1.4.3 generally requires 4.5:1 for normal text and 3:1 for large text. SC 1.4.11 applies a 3:1 threshold to necessary non-text visual information against adjacent colors, subject to its exceptions. Measure the final pair, including overlays. A shadow touching only part of a glyph is a poor basis for predictable contrast. Use the [contrast calculator](../scripts/contrast.mjs) for opaque sRGB inputs. For an image-backed toolbar, sample the weakest part behind each label or give the toolbar a controlled surface. [Text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) · [Non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)

## Control the area and intensity of an accent

![Three colored channel badges compared with one warm Armed badge and two neutral Idle badges](../assets/appearance/accent.webp)

Find the armed input at a glance. On the left, color tells you *which channel* a badge belongs to, even though its text reports recording state. On the right the color change coincides with a change of state. If channel identity also matters, retain a small persistent swatch beside the name and leave the badge to report recording state. Judge the whole list with sixteen channels. Three attractive swatches can become sixteen competing landmarks.

Hue separates families, lightness establishes figure and ground, and chroma changes how strongly a region calls for attention. Treat the *area* covered by a color as a fourth variable. A small vivid dot can become oppressive as a full-width selected row. Reduce chroma or move the accent to a leading edge, then verify selection remains visible across the full row. A dark border on a pale panel can define a tool boundary more quietly than flooding the entire panel with the brand hue.

For a coherent warm or cool theme, tint neighboring neutrals slightly in the same direction and keep their lightness steps readable. For a single task accent, try a hue farther from the surrounding neutrals, first as a small mark. Complementary colors at similar lightness can remain hard to read where thin edges meet. Separate text and ground in lightness before tuning hue. Compare the same swatch on the canvas, selected surface, and elevated panel: nearby colors can change its apparent warmth and prominence even when the token is identical. Document the winning pair and its occupied area, not merely the hex value.

## Choose the palette from the variable

![Five teal steps for buffer use from zero to full, and a blue-neutral-brown scale centered on zero gain trim](../assets/appearance/palettes.webp)

Buffer use has an order. Increase lightness contrast consistently from low to high and keep the numerical percentage available. Gain trim has a meaningful center. Reserve the neutral step for zero, move toward a different hue on either side, and show a signed value. Equal distances from the center should look comparably prominent when they represent equally important excursions. For a bus name, which has *identity* but no order, a ramp invites a false ranking. Use a small categorical palette with persistent bus labels. Reordering the mixer must preserve the bus-to-color mapping.

**Build the ramp on the destination surface.** Set the endpoints, then inspect neighboring steps at the size of the smallest mark. Perceptual color spaces such as OKLCH are useful for proposing steps. Inspect the displayed sRGB result after gamut mapping, especially around saturated endpoints. Two swatches that look distinct on a palette page can merge as one-pixel traces. Reduce the number of classes, add a stroke pattern or direct label, or isolate a selected series. Avoid introducing more hue categories just to exhaust a palette.

**Adapt to the host.** On Windows test system contrast themes and an accent close to the warning hue. On KDE test the user's palette, including selected text. On Apple platforms inspect increased contrast and light/dark appearances. In a DAW, a track color can be supplied by the user. Put that color on a swatch or edge when using it as a whole-row fill would make labels unpredictable. In a web forced-colors pass, check native focus and borders after fills or shadows disappear.

**Review sequence.** Render the ordinary, selected, focused, warning, and simultaneous states with the same data. Inspect at actual size, in grayscale, and with representative color-vision simulations. Check named roles with assistive technology and repeat the task with a changed OS accent. Record the failing foreground/background pair and affected task in DESIGN.md. A simulation checks one representation and cannot establish a user's experience.
