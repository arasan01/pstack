# Interaction techniques

## Fine adjustment and exact values

Use when continuous parameters need both sweep and precision. Make pointer drag effective at normal speed, provide a slower movement if the host conventions support it, and keep a visible or discoverable exact path. Document keyboard steps, reset and edit cancellation. Parse and display user units deliberately. Long drags and pointer capture must end or cancel on interruption without leaving a stuck gesture. Check typed, dragged, automated, and reopened values at endpoints and on nonlinear scales.

![Pointer and touch editors for the same EQ band, both set to 1,250 Hz](../assets/studies/frequency.webp)

Starting at 1,250 Hz, ask for 1,260 Hz, then 1,253 Hz. The touch stepper covers the first edit in one tap. Direct entry covers the second on either surface. Check that both paths affect Bell 2 and share its undo history.

## Focus, panes and drag alternatives

Place focus by task order, not paint order. Return it to a meaningful control when a popover closes or its owner disappears. Restore a predictable target after pane collapse and distinguish focus from selection. Use drag for arrangement when it maps to the work, but provide an equivalent command for moving or reordering items. Add a shortcut only if it does not conflict with the platform or host. Test dock changes, zoom, selection, and shortcuts with keyboard only.

## Timeline, snapping and ranges

Make playhead, selected items, and time range visually distinct. Label time in the domain's units and expose snap state at the point of use. Preserve the location being edited when zooming around it. Choose snap candidates and ties deterministically. Provide an override and exact entry when precision matters. Verify a selection that crosses the visible range, a drag ending outside the viewport, and the undo behavior of one edit gesture. Don't borrow waveform controls for a task that only needs a basic range.

## Metering and real-time readouts

Name what is measured, where in the chain it is measured, and in which unit. Do not label peak, RMS and loudness as if they were interchangeable. Mark references, clip and hold indicators distinctly from the animation. Choose a presentation rate and decay that support the task. Preserve short peaks if the display could otherwise miss them. Distinguish silence from stopped or stale data, and offer a stable accessible readout rather than announcing every animation step. If reset clears a held indicator, make it explicit.

Verify with known input or a fixture, silence, a short transient, a sustained overload where safe, and disconnected or paused input. Confirm that metering does not silently change its meaning when gain, mute, or mode changes.

Sources: [OBS Mixer Technical Details](https://obsproject.com/kb/audio-mixer-technical-details), [Ableton automation and envelopes](https://www.ableton.com/en/manual/automation-and-editing-envelopes/), and [WCAG 2.2](https://www.w3.org/TR/WCAG22/).
