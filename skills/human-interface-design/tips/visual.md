# Visual techniques

Find the symptom in the table. Change one shared value or the placement of related elements before adding an exception. Inspect the result at actual size and at scales that can expose the problem.

| Symptom | Technique | Test or limit |
| --- | --- | --- |
| An icon looks off-center despite aligned bounds | Start with consistent icon boxes and stroke weights. Move asymmetric artwork within its box until it looks centered. Keep the hit area the same. | Compare adjacent icons at actual size and at different pixel densities. Keep regular alignment for icons that do not need correction. |
| Dense panes are hard to scan | Share dividers across rows. Use labels and alignment to group related items. Reduce the emphasis on decoration before reducing row padding. | Try finding the same item at both densities. Keep text readable and adjacent targets distinct. Use cards only when the divisions help with the work. |
| A changing readout shifts the layout | Use tabular figures if available. Leave room for signs and units. Align decimals when readers compare values. | Try negative values, the largest values, long units, and localized decimal separators. Do not insert spaces to align numbers. |
| Japanese and Latin text look cramped or shift | Check glyph coverage, fallback font metrics, baselines, and line breaks with representative Japanese strings. Match fonts by apparent size rather than point size. | Test kana, kanji, Latin units, and long unspaced text. Wrap or reflow critical labels instead of clipping them. |
| Dark panes blend together | Give the canvas, panel, border, text, focus, selection, and warnings distinct color roles. Add a tonal difference or a line where users need to see a boundary. | Check contrast against adjacent colors during hover, selection, and keyboard focus. Give warnings a cue besides hue. |
| Nested borders or corners look uneven | For a constant inset, subtract the inset from the outer radius. Use zero if the result is negative. Adjust by eye if the shape or antialiasing makes the curves look uneven. | Inspect thin strokes at fractional scaling. Use nested borders only where the boundaries matter. |
| Hairlines or icons blur at some scale factors | If needed, use the toolkit's pixel snapping for thin horizontal and vertical lines. Do not manually snap text or hit areas. | Compare whole and fractional scale factors in the target renderer. Distinguish physical pixels from logical pixels. |
| Decoration competes with important controls | Use elevation, saturation, or weight to emphasize what users need to see or do first. Keep critical status visible when it persists. | Scan the screen, navigate by keyboard, and inspect it without color. The current task and keyboard focus should both remain identifiable. |

Use a perceptual color space such as OKLCH to try palette steps, then check contrast in the rendered interface. For more detail, see [Apple typography](https://developer.apple.com/design/human-interface-guidelines/typography), [W3C Japanese Layout Requirements](https://www.w3.org/TR/jlreq/), and [CSS Color 4](https://www.w3.org/TR/css-color-4/).

![Six stereo meters share a scale and show held peaks as lines. Music's mute control is latched.](../assets/studies/mixer.webp)

In this earlier mixer capture, compare the held peaks across the aligned strips. The dot beside Music marks selection. The latched **Mute** button and broken route line show where the signal stops. In the current [Monitor mix](../designbook/examples/index.html#app=monitor-mix), use the separate **Music to Broadcast send** switch to disconnect that send. Check that you can distinguish keyboard focus from the selected insert and from the send's connection state.
