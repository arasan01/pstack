# Choose a display from the question

![Cabinet temperature measured before and after an outage: one trace bridges the gap across the alarm line while the other explicitly breaks at missing samples](../assets/appearance/signal.webp)

Both plots have the same observed samples, time range, and alarm threshold. The left line appears to tell you when the cabinet crossed 28°C. That segment is interpolation across a period with no readings. On the right the observed segments stop at the gap. You can say the sensor was above the threshold at the first reading after the gap. You cannot give the exact crossing time from these samples.

| Operator's question | Presentation | Common failure |
| --- | --- | --- |
| Which bus peaks highest? | Sortable table or horizontal bars sharing a baseline, with numeric values for ties. | Sorting on every sample makes the intended row move under the pointer. Freeze the order during interaction or use an explicit sort. |
| Has noise increased in the last minute? | Time history with a stable interval and a visible unit. | Automatic vertical rescaling makes a quiet interval look volatile. Mark zoom and share scales when panels are compared. |
| Did either signal exceed a limit? | Threshold in data coordinates plus a held event indicator if a brief exceedance matters. | A slowly refreshed number never shows the brief event. Define detection and hold independently of paint frequency. |
| How are requests distributed? | Histogram with labeled bins, observation window and count. | A mean conceals a slow tail. Unequal sample counts can masquerade as changed performance; compare proportions when asking about the shape. |
| What exact sample should I edit? | Overview for location, zoomed editor for precision, and an exact value entry. | A smoothed overview suggests intermediate values the editor cannot select. Distinguish samples, interpolation and the editable parameter. |

## Define zero, missing, stale, and out of range

Zero gain, a silent input, muted output, and a disconnected device can all produce a quiet meter, yet imply different next actions. Show the unit and measurement point, preserve the reason for unavailable values, and distinguish a held peak from the current reading. If the last value stays visible after disconnect, mark it as stale with a time or age. A label reading “−12 dBFS · last seen 8 s ago” supports a different decision from a live −12 dBFS.

Length encodes distance from a baseline. A bar beginning at 98 can exaggerate the difference between 99 and 100 if interpreted as total magnitude. A line or dot on an explicitly labeled narrow range can show small variation when that is the task. With a diverging measure, put the meaningful reference in a fixed position and label the sign. Provide direct series labels or line styles when color traces overlap. Keep overlays and readouts away from the point under inspection.

**Design review.** Give reviewers the fixture and ask what is known, estimated, and missing. Change only the scale, gap treatment or representation and ask again. Record the data transformation as part of the design: smoothing window, decimation, clipping, stale timeout, units and baseline. A graph can be rendered exactly as designed and still answer the wrong question.
