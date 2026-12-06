# Interaction techniques

## Fine adjustment and exact values

Let users drag at normal speed across the continuous range. If the host supports a fine-adjust gesture or modifier, offer a slower adjustment. Provide a way to enter an exact value that users can see or discover. Specify the keyboard steps, what reset restores, and how users cancel an edit. Define how the control parses and displays units. If an interruption occurs during a drag, end or cancel the gesture and release pointer capture. Check that the next edit starts normally. Compare values after typing, dragging, automation, and reopening. Check both endpoints and values on nonlinear scales.

![Pointer and touch editors for the same EQ band, both set to 1,250 Hz](../assets/studies/frequency.webp)

Start at 1,250 Hz and ask the user to set 1,260 Hz, then 1,253 Hz. One tap on **+** reaches the first value in the touch editor. Direct entry reaches the second value in either editor. Check that both edits change **Bell 2**. Use the same undo history to reverse both edits and return to 1,250 Hz.

## Focus, panes and drag alternatives

Move keyboard focus in task order, even when that differs from visual order. When a popover closes or its owner disappears, return focus to a control the user can still operate. Choose where focus moves when a pane collapses. Make the focus outline distinct from selection. If users arrange items by dragging, offer a command that moves or reorders the same items. Check for platform and host conflicts before adding a shortcut. Using only the keyboard, test dock changes, zoom, selection, and shortcuts. Check where focus lands after each layout change.

## Timeline, snapping and ranges

Use distinct marks for the playhead, selected items, and time range. Show time in the units the task uses and put the snap state near the edit controls. When the user zooms, keep the edited location in view. Choose snap targets consistently and define what happens when two targets are equally close. If precision matters, let users override snapping and enter an exact value. Drag to select a range that extends beyond the viewport. End the drag outside the viewport. Check both endpoints. Undo once and check that the entire gesture is reversed. Use a basic range control if the task does not need a waveform.

## Metering and real-time readouts

Label what the meter measures, where in the signal chain it measures, and which unit it uses. Do not substitute peak, RMS, or loudness for one another. Distinguish the reference marks, clip indicator, and held peak from the live meter. Set the update rate and decay to suit what the user needs to notice. Hold short peaks if the live meter could miss them. Distinguish silence from paused or stale data. Offer a stable accessible readout without announcing every update. If a reset clears a held value, say which value it clears.

Use a known input or fixture. Test silence, a short transient, a sustained overload where safe, and disconnected or paused input. Check that a transient leaves a held peak and that a paused input does not look like silence. Change gain, mute, and mode. Check that the meter still reports the stated measurement and location in the signal chain.

Sources: [OBS Mixer Technical Details](https://obsproject.com/kb/audio-mixer-technical-details), [Ableton automation and envelopes](https://www.ableton.com/en/manual/automation-and-editing-envelopes/), and [WCAG 2.2](https://www.w3.org/TR/WCAG22/).
