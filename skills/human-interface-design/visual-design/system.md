# Establish visual hierarchy

Choose a screen with real data. Identify what users must find first, what context supports that decision, and what detail they can consult later. For input monitoring, that might be the clipping channel, its meter, and elapsed time. Giving all labels equal emphasis makes exceptions harder to distinguish.

1. Work in grayscale first. Use size, weight, and alignment to establish the reading order of headings, values, units, and commands. For cross-row comparison, stabilize the positions of digits and units.
2. Vary spacing within and between groups. Remove the row backgrounds temporarily to see whether separate cards are needed to prevent misreading.
3. Assign colors to meanings. Status, selection, and focus can coincide. If all three use the same background, information disappears. Exercise combinations in light, dark, and high-contrast appearances.
4. Use motion to explain origin, destination, or ongoing work. Keep repeated actions responsive while animations finish. Verify that reduced motion preserves meaning.

For optical correction, Japanese text mixed with numerals, and hairlines at fractional scales, see [Visual techniques](../tips/visual.md). Use the temperature example below to inspect axes and missing data in comparison views.

## Calibrate numeric rhythm in a 16-channel mixer

Put `−9.9`, `−10.0`, `−∞`, and `Disconnected` in the same panel. A component sized only for the shortest normal value can shift digits and the neighboring Mute target at a threshold crossing. Include all four states before choosing colors.

| Observation | Adjustment | Conditions to retest |
| --- | --- | --- |
| The decimal point shifts at −9.9 → −10.0 | Use a fixed number of decimal places, tabular figures, and a right-aligned numeric region ending immediately before the unit. | Minus and plus signs, decimal-comma locales, and fallback fonts. Tabular digits alone do not stabilize signs or units. |
| Sixteen repeated dB labels form a distracting stripe | Put the shared unit in the column header. Retain it in accessible values and standalone tooltips. | Separate columns for different measurements. Do not merge dBFS and LUFS under one heading. |
| A clip warning disappears on the selected row | Use row fill for selection, an outline on the control for keyboard focus, and a persistent marker at the end of the meter for clipping. | Selection, focus, and clipping occurring together. Check contrast against the composited selection surface in dark mode. |
| The peak value at the right changes too fast to read | Decide whether the task needs instantaneous or held peaks. Specify hold/reset behavior and where in the signal chain the value is measured. | Ensure a held value after stopping or disconnecting cannot be read as a current overload. |

**Calibration sequence.** Inspect one magnified row, all 16 at actual size, and the panel in motion with real data. Check glyph shapes and focus edges in the first view, vertical scanning in the second, and flicker and tracking in the third. Record the inspection scale. Revert an attractive close-up change if it causes misattribution of warnings several columns away at actual size.

![Music selected in a three-channel mixer, with focus on Muted and Music named in the inspector](../assets/studies/mixer.webp)

Start at the pre-mute peak column and move down without following the row labels. Then trace Music across to the inspector. Column alignment supports comparison across channels, while the repeated name supports inspection of one channel.

## Identical-looking graphs can imply different decisions

Compare temperatures A = 20→21°C and B = 20→30°C. If each panel independently autoscales from its minimum to its maximum, both lines rise at the same angle. To answer “Which changed faster?”, use the same time range, vertical scale, and plot height. Make the start and end values readable. Autoscaling can reveal small fluctuations in A's detail view. Label that axis range and avoid carrying the zoom into the comparison view.

Break the line across a 10-second interval with no samples. Filling it with zero implies sudden cooling. Joining the endpoints suggests continuous observation. If the warning threshold is 28°C, draw it in data coordinates and label its name and unit beside the line so color alone does not carry its meaning.

**Prototype questions.** Ask when B first crossed the threshold, whether it crossed during the gap, and how the two temperature changes compare as a ratio. “Unknown” is a valid answer for the missing interval. Before labeling every point, fix axes, scales, units, or missing-data treatment that obstruct the required comparison.

## Refine one presentation decision at a time

Compare [color roles and palette construction](color.md), [typography and icons](typography-icons.md), [density and art direction](density-direction.md), [data presentation](data-display.md), and [motion and continuity](motion.md). Keep content and application state fixed while changing the visual treatment.
