# Establish visual hierarchy

Choose a screen with real data. Identify what users need to find first, what helps them decide, and what they can look up later. For input monitoring, the channel that is clipping may come first, its meter next, and elapsed time last. If all labels have equal emphasis, a clipping warning is harder to spot.

1. Work in grayscale first. Use size, weight, and alignment to order headings, values, units, and commands. Keep digits and units in stable positions when users compare rows.
2. Use different gaps within and between groups. Hide row backgrounds and check whether readers still associate each value with the correct row.
3. Give status, selection, and focus distinct cues. If all three use the same background, one can cover another. Check combinations in light, dark, and high-contrast appearances.
4. Use motion to show an item's origin, its new position, or that work is pending. Keep the interface responsive to repeated commands during transitions. Check that users can recognize the result with reduced motion.

See [Visual techniques](../tips/visual.md) for optical alignment, Japanese text with numerals, and hairlines at fractional scales. Use the temperature example below to check scales and missing data in comparisons.

## Calibrate numeric rhythm in a 16-channel mixer

Put `−9.9`, `−10.0`, `−∞`, and `Disconnected` in the same panel. If a readout fits only the shortest value, a longer value can shift the digits and the neighboring **Mute** target. Make room for all four states before choosing colors.

| Observation | Adjustment | Conditions to retest |
| --- | --- | --- |
| The decimal point shifts when −9.9 changes to −10.0 | Use a fixed number of decimal places and tabular figures. Right-align the number just before the unit. | Test minus and plus signs, locales with decimal commas, and fallback fonts. Tabular digits alone do not align signs or units. |
| Sixteen dB labels compete with the values | Put the shared unit in the column header. Keep the unit in accessible values and standalone tooltips. | Use separate columns for different measurements. Do not put dBFS and LUFS under the same heading. |
| A clipping warning disappears on the selected row | Use a row fill for selection, an outline for keyboard focus, and a persistent clipping marker at the end of the meter. | Test all three states together. Check contrast against the final selection background in dark mode. |
| The peak number changes too fast to read | Choose instantaneous or held peaks based on the task. Define when a held peak clears and where you measure it in the signal path. | When playback stops or the device disconnects, check that users cannot mistake a held peak for a current overload. |

**Calibration sequence.** Inspect a magnified row for glyph shapes and focus edges. View all 16 channels at actual size to check how people scan the values. Use real data to check for flicker and see whether people can follow changes. Record the display scale. Reject a change that makes it harder to match a warning to its channel at actual size, even if the magnified view looks better.

![Six stereo channel strips share a meter scale. Music is selected and muted, so its Broadcast route is blocked.](../assets/studies/mixer.webp)

Compare the marks across the six strips. The bars show current input levels, and the thin lines mark the separate left and right held peaks. The fader and mute controls sit after these meters in the signal path, so they do not change those input readings. **Broadcast** shows the selected channel's estimated send peak when unmuted. When Music is muted, its send is empty even though both input meters are active. The send meter is vertical beside the bank in wide windows and horizontal beneath it in narrow windows.

## Identical-looking graphs can imply different decisions

Temperature A rises from 20°C to 21°C. Temperature B rises from 20°C to 30°C. If you scale each panel to its own range, both lines rise at the same angle. To compare rates of change, use the same time range, vertical scale, and plot height. Make the start and end values readable. A detail view can use a narrower scale to show small fluctuations in A. Label that range and keep the shared scale in the comparison view.

Break the line across a 10-second interval with no samples. Plotting zero implies sudden cooling. Joining the endpoints implies continuous readings. If the warning threshold is 28°C, draw the threshold line at 28°C on the plot. Label the warning and its unit beside the line so readers do not need color to identify it.

**Prototype questions.** Ask when B first crossed the threshold, whether it crossed during the gap, and the ratio of the two temperature changes. Accept "Unknown" when the gap prevents an answer. Before labeling individual points, fix any problem with the axes, scales, units, or gap that prevents readers from answering.

## Refine one presentation decision at a time

Use [color roles and palette construction](color.md), [typography and icons](typography-icons.md), [density and art direction](density-direction.md), [data presentation](data-display.md), and [motion and continuity](motion.md) to refine the relevant choice. Keep content and application state unchanged as you compare treatments.
