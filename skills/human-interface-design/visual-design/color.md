# Design a color system around decisions

Imagine that Mic 2 is selected, its last peak clipped, and keyboard focus is on **Reset**. If each state changes the same background, one can hide another. Give selection, clipping, and focus distinct cues.

![The same selected Mic 2 row in light and dark appearances, with a labeled clip warning and a focus ring around Reset](../assets/appearance/themes.webp)

For the overall look of an app, start with a [visual baseline by impression and working conditions](../designbook/baselines/index.md). The ramps below serve a different purpose. They encode the values in a chart, level, or measurement.

## Assign colors to pairs

| Decision | Role in the example | What to check |
| --- | --- | --- |
| Which channel am I editing? | A different background spans the selected row, and the channel name uses a heavier weight. | Check adjacent rows, alternating stripes, selection without focus, and selection in an inactive window. |
| What needs intervention? | A triangle and the label **Clip** identify a held overload. Amber marks the warning near the label. | Check in grayscale whether operators can distinguish the warning from an amber channel tag. Verify that acknowledgment clears only the held event. |
| What will Space activate? | A ring outlines **Reset** within the selected row. | Check the whole ring against the row background and near the edge of the scroll area. |
| What belongs to the product? | A brand accent identifies a few recurring product elements or actions. | Put the most important fault beside the primary action. Check which draws attention first and whether it should during a fault. |

Define foreground and background together. In this example, warning text in `#873A00` on `#D8EAFA` has a contrast ratio of 6.48:1 in light appearance. The dark pair, `#FFBF83` on `#344C60`, has a ratio of 5.55:1. Using the light theme's text color on the dark row reduces contrast. Name colors by role in each component, such as warning text on a selected row. Record the actual color pairs for each appearance so you can test a theme change without inspecting every component.

For web content, [WCAG 2.2 SC 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) generally requires 4.5:1 for normal text and 3:1 for large text. [SC 1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) requires 3:1 for necessary non-text visual information against adjacent colors, subject to its exceptions. Measure the final colors, including overlays. A shadow behind part of a glyph cannot provide consistent contrast. Use the [contrast calculator](../scripts/contrast.mjs) for opaque sRGB colors. If a toolbar sits over an image, sample the lowest contrast behind each label or give the toolbar a consistent background.

## Control the area and intensity of an accent

Apply the [priority principle](../SKILL.md#prioritize-the-cues-for-the-next-decision) before choosing an accent. In a launcher, give the app name and icon more emphasis than the category label. Put a warning that requires action beside the affected value.

Compare the screen at rest with the same screen when the user needs to act. Look at both versions in grayscale at the intended size. Check whether you can identify the first target without relying on hue. Measure contrast separately against the colors that actually appear, including the lightest and darkest areas behind a translucent panel.

![Three colored channel badges compared with one warm Armed badge and two neutral Idle badges](../assets/appearance/accent.webp)

Find the armed input. On the left, the badge color identifies the channel, while the text reports recording state. On the right, color distinguishes **Armed** from **Idle**. If people also need color to identify channels, put a small swatch beside each channel name and use the badge for state. Inspect the full list with sixteen channels. Colors that are distinct in a sample of three can compete for attention in a longer list.

Hue can distinguish categories. Lightness separates a mark from its background. Chroma and area affect how much attention the mark gets. A vivid color that works on a small dot can draw too much attention when it fills a selected row. Reduce chroma or move the color to the leading edge. Then check that users can still identify the selected row. A dark border can mark a tool boundary without tinting the whole panel.

For a warm or cool theme, tint adjacent neutrals slightly in the same direction and keep the differences in lightness visible. For a task accent, first try a small mark in a hue that differs from the surrounding neutrals. Complementary hues can still be hard to distinguish when their lightness is similar and their edges are thin. Establish lightness contrast between text and background before adjusting hue. Compare the same accent on the canvas, the selected row, and an elevated panel. Neighboring colors can change how it looks even when its value stays the same. Record the chosen foreground and background and how much area the accent covers.

Check adjacent areas before changing the entire palette. In a worklist, the selected row, active filter, and inspector can end up with the same pale blue fill. The fill then signals three different things. Try a blue edge on the selected row, an underline on the active filter, and a neutral inspector. Keep the cue at its normal size and under keyboard focus. If the work still looks washed out, increase the contrast of the text or the cue that needs emphasis. Do not darken every surface or increase saturation across the theme.

In a launcher that relies on recognizable icons, give the wallpaper, shelf, and icon backplates less visual weight than the app icons. Keep focus and selection distinct from the icon colors. Compare the full launcher with the same icons before applying a wallpaper tint to more than one layer.

**Remove a color before replacing it.** Capture the same state with and without the cue. In an earlier [mixer](../designbook/examples/index.html#app=monitor-mix) treatment, matching track bands suggested groups, but the interface had no group names or group actions. Removing the bands preserved track names, selection, and routing. If your tool has groups, put a swatch beside a group name. Ask an operator to identify a group and distinguish it from the selected track before adding more emphasis.

Before adapting a reference, put the normal state and the state that needs action beside each other. If a blue bar only labels the page, test the screen without the bar. The inventory row and Record action should still be easy to find. If the same hue fills both a warning and its surrounding chrome, keep the color on the warning. Read the [color rules for new interfaces](../SKILL.md#keep-color-tied-to-a-role) before adding a hue.

## Choose the palette from the variable

![Five teal steps for buffer use from zero to full, and a blue-neutral-brown scale centered on zero gain trim](../assets/appearance/palettes.webp)

Buffer use has an order. Increase lightness contrast from low to high and keep the percentage available. Gain trim has a meaningful center. Use a neutral step for zero, a different hue on each side, and a signed value. If two equally important deviations are the same distance from zero, give them comparable emphasis. Bus identity has no order, so a ramp can suggest a ranking that does not exist. Use distinct colors with persistent bus labels. Keep each bus's color when the mixer reorders it.

**Build the ramp against the background where it will appear.** Set the endpoints, then inspect neighboring steps at the size of the smallest mark. Use a perceptual color space such as OKLCH to propose steps. Inspect the displayed sRGB colors after gamut mapping, especially at saturated endpoints. Two distinct swatches can look alike when drawn as one-pixel lines. Use fewer classes, vary the stroke pattern, label a series directly, or isolate the selected series. Do not add categories merely to use every color in a palette.

**Adapt to the host.** On Windows, test system contrast themes and an accent close to the warning hue. On KDE, test the user's palette, including selected text. On Apple platforms, inspect increased contrast and both light and dark appearances. In a digital audio workstation, the user can supply a track color. If a full-row fill makes label contrast unpredictable, put the color on a swatch or edge. On the web, check that native focus indicators and borders remain visible in forced colors when fills or shadows disappear.

**Review sequence.** Render ordinary, selected, focused, and warning states with the same data. Also render states that coincide. Inspect them at actual size, in grayscale, and with representative simulations of color vision. Check accessible names and roles with assistive technology, then repeat the task after changing the system accent. Record any failing foreground and background pair and the task it affects in `DESIGN.md`. Simulating color vision can reveal cues that depend on hue, but it cannot tell you how an individual user sees the interface.
