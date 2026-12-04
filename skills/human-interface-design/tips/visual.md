# Visual techniques

Choose by symptom. Adjust one underlying token or relationship before adding exceptions. Inspect both the intended scale and awkward scales.

| Symptom | Technique | Test or limit |
| --- | --- | --- |
| An icon appears shifted despite equal bounds | Align consistent icon boxes and stroke weight first. Nudge an asymmetric mark by optical center without shrinking the hit area. | Compare adjacent icons at actual size and multiple DPIs. Keep alignments for most icons mechanical. |
| Dense panes feel noisy | First share dividers across rows, group by labeling and alignment, and de-emphasize noninteractive chrome. Then consider reducing row padding. | Compare a short scan with both densities. Preserve legibility and separate adjacent targets. Full cards are useful only if their separation serves the work. |
| A changing readout makes the layout jump | Use tabular figures where supported, reserve sign and unit space, align decimals when users compare values. | Try negative values, maximum magnitude, long units and localized decimal separators. Avoid fake alignment with spaces. |
| Mixed Japanese and Latin look cramped or jump | Check glyph coverage, fallback metrics, vertical alignment and actual line breaking with representative Japanese strings. Pair fonts using perceived size rather than matching nominal sizes. | Test kana, kanji, Latin unit strings and long unspaced text. Let critical labels wrap or reflow rather than clipping them. |
| Dark panes blend together | Define a small semantic palette for canvas, panel, border, text, focus, selection and critical states. Add tonal separation or a line only where an edge matters. | Check contrast against actual adjacent colors and across hover, selection and focus. Do not encode warnings only by hue. |
| Nested borders or corners look uneven | At a roughly constant inset, begin with inner radius equal to outer radius minus inset, clamped at zero. Optically tune where geometry or antialiasing differs. | Inspect thin strokes at fractional scaling. Apply only when nested surfaces actually need an edge. |
| Hairlines or icons blur at some scale factors | Use toolkit-supported pixel snapping for thin axis-aligned rules if needed. Avoid snapping text placement or interaction geometry by hand. | Compare common and fractional scale factors on the target renderer. Keep physical and logical pixels distinct. |
| Important controls and decorative accents compete | Give emphasis to the information or action users need first. Use elevation, saturation or weight sparingly and leave persistent critical status distinguishable. | Scan at a glance, navigate by keyboard, and view without color. The current task and focus should both remain legible. |

Sources for follow-up: [Apple typography](https://developer.apple.com/design/human-interface-guidelines/typography), [W3C Japanese Layout Requirements](https://www.w3.org/TR/jlreq/), and [CSS Color 4](https://www.w3.org/TR/css-color-4/). Use perceptual color tools such as OKLCH to explore palette steps where useful, then validate rendered contrast in the target environment.

![Music selected in a three-channel mixer, with focus on Muted and Music named in the inspector](../assets/studies/mixer.webp)

Trace the right edge of the three peak readings. The sign, decimal and unit share a predictable position. Then inspect the selected row: its background groups the channel while the smaller outline identifies the button that will respond to the keyboard.
