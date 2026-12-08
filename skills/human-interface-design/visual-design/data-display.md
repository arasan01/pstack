# Choose a display from the question

![Two plots of cabinet temperature around an outage. One joins the readings across the alarm line. The other leaves a gap where samples are missing.](../assets/appearance/signal.webp)

Both plots use the same samples, time range, and alarm threshold. The left plot appears to show when the cabinet temperature crossed 28°C. That part of the line connects readings across a period with no samples. The right plot leaves the gap visible. The first reading after the gap is above the threshold. The samples do not tell you the exact crossing time.

| Operator's question | Presentation | Common failure |
| --- | --- | --- |
| Which bus peaks highest? | Use a sortable table or horizontal bars with a shared baseline. Include numbers to check ties. | Sorting on every sample can move the target row under the pointer. Keep the order fixed during interaction or let users sort on demand. |
| Has noise increased in the last minute? | Show a time history with a fixed interval and a visible unit. | Automatic vertical rescaling can make small changes look large. Label the zoom range and use a shared scale for comparisons. |
| Did either signal exceed a limit? | Put the threshold at its value on the scale. If a short exceedance matters, keep the event marker visible. | A slowly refreshed number can miss a brief event. Specify how the system detects an exceedance and how long it keeps the marker visible. Set the display refresh rate separately. |
| How are requests distributed? | Show a histogram with labeled bins, the sample count, and the time window. | A mean can hide a small share of slow requests. If sample counts differ, compare proportions to see whether the distribution changed. |
| What exact sample should I edit? | Use an overview to find the sample, a zoomed editor to inspect it, and a field for the exact value. | Smoothing can suggest intermediate values that users cannot select. Make clear which points are samples, which are interpolated, and which value users can edit. |

## Define zero, missing, stale, and out of range

A gain setting of 0 dB describes the fader, not the input level. A quiet meter alone cannot tell an operator whether the input is silent, the output is muted, or the device is disconnected. Show the unit and where you measure the signal. If a value is unavailable, show why. Distinguish held peaks from current readings. If you retain the last value after a disconnect, show when you measured it. For example, "−12 dBFS, last seen 8 s ago" is not a live reading.

Bar length shows distance from a baseline. If a bar starts at 98, people who read it as total magnitude can overestimate the difference between 99 and 100. To show small changes, try a line or dot plot with a clearly labeled narrow range. For measurements that extend in both directions, fix the reference point and label the sign. When traces overlap, identify each series with a direct label or distinct line style. Keep overlays and readouts clear of the point users are inspecting.

Check the reported value, its expected position on the scale, and where the mark appears. In [Light table](../designbook/examples/index.html#app=image-light), 100% is 40% of the way along the scale from 60% to 160%, not halfway. In [Cut room](../designbook/examples/index.html#app=cut-room), the proposed trim and the committed cut share a frame axis. At a known value, check that the mark aligns with its tick and stays visible over the clip. The number can be correct even if the mark is in the wrong place.

**Design review.** Show reviewers the example and ask which values they know, which are estimates, and which are missing. Change only one aspect of the display, such as its scale, gaps, or marks, and ask again. Record the smoothing window, sample reduction, clipping, stale timeout, units, and baseline that the graph uses. Check that the finished graph answers the operator's question.
