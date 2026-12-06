# Composition, beauty, and the work a screen supports

## Where an impression of beauty can come from

In a mastering plugin, an engineer can see the scale, the gain-reduction reading, and the main control before playing audio. During playback, the digits change without shifting the controls. Part of the appeal may come from how readily the engineer can read the display. [Processing fluency](https://pubmed.ncbi.nlm.nih.gov/15582859/) offers one explanation for aesthetic pleasure. It does not predict individual preferences or prescribe a style.

A musician might like an engraved dial, recognize it as a control, and still struggle to read its value. Assess visual consistency, character, and behavior separately:

| Judgment | Design choice | What to check |
| --- | --- | --- |
| Visual consistency | Repeat a few alignments, edge treatments, and type roles. | Compare the default, selected, and error views. Which element looks out of place? |
| Character | Give one feature a distinct treatment that fits the work. Try a larger gain dial, a distinctive waveform, or a different title face. | Ask what people remember after closing the screen. Did that feature help with the task? |
| Behavior during use | Keep targets steady and values aligned. Make edits reversible and use consistent feedback. | Repeat an adjustment ten times. Resize the window during one adjustment, then undo. Record jumps, missed inputs, and interruptions separately from preferences. |

To compare two visual treatments, keep the content, wording, and behavior the same. Alternate which treatment people see first. Ask which suits the tool and what detail led them to that answer. Then ask them to find a clipping channel in each. Revise a preferred treatment if people miss the warning. Record both observations in `DESIGN.md` so you can fix the warning without losing the detail people valued.

## Budget space by relationship

Use different gaps to attach a label to a control, separate operations, and leave room to operate a control. In a stereo channel strip, equal gaps above and below **Pan** can leave two knobs equally close to the label. Use a smaller gap between the label and its knob than between that pair and the next control. Cover the enclosing borders and check whether users can still tell which knob **Pan** labels. Keep baselines and scales aligned across channels, even when one label wraps.

![Wide and narrow time range inspectors keeping the same two time values side by side](../assets/studies/inspector.webp)

Both widths show the same selection. The narrow panel puts the label above the values so the start and end can stay on one baseline. Wrapping only the end value makes the two endpoints harder to compare.

**Worked width budget.** In a 360-unit asset inspector, reserve 16 units at each edge, 96 for each value field, and 8 between the fields. The remaining 128 units must fit the label and its trailing gap. A 12-unit gap leaves 116 for the label. Measure a translated label at the supported text size. If it needs 144 units, the row is 28 units short. Move the label above the fields to keep their values side by side. Shrinking the fields instead may cut off a sign or unit. In a table, where readers compare values across rows, put shared labels in the header so the columns still align. These dimensions describe the example, not platform targets.

Check spacing inside controls, between controls, and between regions. Inside a control, check the glyph and the hit area separately. Between controls, check which label belongs to each control and whether people activate a neighbor by mistake. Between regions, check which information the user needs in view at the same time. Inspect the visible gap as well as the layout boxes. Font ascent, icon padding, and borders affect what the eye sees. Test the shortest, longest, and two-line labels at actual size. Check populated and empty views before making a spacing choice a shared token.

## Layer cues on one instrument

Use the same area when monitoring and adjustment call for different cues. At rest, the [mixer](../designbook/examples/index.html#app=monitor-mix) shows the fader position as a thin mark. While you drag, the opaque cap covers the part of both input meters it crosses, and changing numerical readouts recede. Judge the adjustment by listening rather than aligning the cap with the bars. Release to return to the monitoring view without changing the gain again.

![Music's fader cap obscures part of its two input meters; the other channels stay visible.](../assets/studies/mixer-adjusting.webp)

Choose the cue that fits the task. When the operator adjusts by ear, keep meter fills and numbers from dominating the adjustment. Do not snap values to round numbers for visual neatness. For a headroom check, make the meters prominent instead. Keep critical warnings available in both cases. Observe what operators attend to when adjusting by ear and when checking a level. A silent example can show which cue is most prominent, but it cannot tell you how the design affects listening.
