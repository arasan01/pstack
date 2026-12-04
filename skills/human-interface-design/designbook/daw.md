# DAW and audio plugin editors

Design for listening, fast experimentation, and exact recall. The plugin editor is one view of host and processor state, not the owner of the session.

![FabFilter Pro-Q EQ display with multiple filter nodes, a spectrum and a band popover](../assets/screenshots/daw.webp)

Follow a single node to its frequency on the horizontal axis. Compare the colored band with the combined curve where neighboring bands overlap. A precise parameter edit should leave the selected node identifiable even when the spectrum is moving. [FabFilter · EQ display](https://www.fabfilter.com/help/pro-q/using/eqdisplay)

## Decide what a parameter means

- Define a stable parameter identity, range, unit, default, step, normalization mapping, and display formatting. Use a meaningful scale for the quantity, such as logarithmic frequency on a wide spectrum axis. Keep graph, keyboard, and typed input consistent. Do not change published parameter identity or mapping without considering saved sessions and automation.
- Give frequent parameters both quick coarse movement and an exact path. Include fine adjustment and reset when appropriate. Make the hit area and label readable without depending on tooltips. Choose a knob when its compact footprint helps, a fader when direct comparison or sweep matters, and a field when exact entry dominates.
- For direct manipulation, pair the graph handle with readable values and an equivalent control path. Keep measured signals and editable parameters visually distinct. An analyzer is a readout, not the authoritative control state.
- Separate UI-only preferences from host-automatable and preset state. Follow format and host conventions for parameter changes and gesture begin/end. Specify what updates the view during automation playback, user gestures, preset load, and session restore. Reflect the host's actual policy for manual override and resume instead of inventing local automation state.

## Work within the host

The host, plugin format, SDK and supported OS versions affect sizing, scale, focus, and automation behavior. Verify the editor at its minimum size, with HiDPI, and with resize disallowed or restricted. Verify entry in a focused field does not unexpectedly toggle transport or steal the host's keys when idle. Reopen the editor and session, test multiple instances, and confirm there is no cross-instance editor state.

Keep drawing and UI work out of the audio callback. Pass measurements through a bounded real-time-safe handoff. When DSP can outpace the display, preserve events or extrema the user needs and coalesce presentation updates on the UI side. Check editor close/reopen and CPU or frame-time impact under audio load.

**Worked example.** For a parametric EQ, drag a band handle for broad moves, then enter frequency or gain exactly in its fields. The host captures one continuous gesture when appropriate. During playback with an envelope, the handle and field reflect the value being presented. The spectrum remains visibly separate from the response curve and the controls.

Sources: [Ableton automation and envelopes](https://www.ableton.com/en/manual/automation-and-editing-envelopes/), [FabFilter Pro-Q display and workflow](https://www.fabfilter.com/help/pro-q/using/eqdisplay), [Pro-Q resizing and scaling](https://www.fabfilter.com/help/pro-q/using/fullscreenandresize), and [JUCE parameter API](https://docs.juce.com/master/classjuce_1_1AudioProcessorParameter.html). JUCE illustrates a contract, not a required toolkit.

## Host updates during an EQ drag

For a 20 Hz–20 kHz frequency axis 600 logical pixels wide, frequency at distance x from the left edge is f = 20 × 1000^(x/600). At x = 200 the value is 200 Hz, and at 400 it is 2 kHz. An octave spans about 60.2 px, so a 60 px drag to the right nearly doubles frequency anywhere on the axis. Putting the arithmetic midpoint of 10,010 Hz at the center would crowd low-frequency handles to the left. The graph's coordinate mapping and the host's parameter normalization are separate contracts. Changing an existing stored parameter to use this formula could change the sound of saved sessions.

| Event | Expected UI and host behavior |
| --- | --- |
| Automation supplies 1 kHz | Update the display without reporting the value back as a user edit. |
| Grab the handle and move it to 2 kHz | Begin one gesture and report user-originated changes. A notification of the editor's own change must not begin another gesture. |
| An external update arrives during the drag | Respect the host's automation mode. Make the display and readout clear about the effective value. A local override must not silently persist indefinitely. |
| Release the handle or lose pointer capture | End the active gesture exactly once and synchronize to the accepted value. A callback must never draw into a closed editor. |
| Type “12” into the field during playback | Keep the edit buffer separate from the playback value so automation cannot overwrite unfinished input. Escape discards the edit and displays the current host value. |

**Regression exercise.** Enter 200 Hz and check that the handle sits one-third of the way across. Move it about 60 px to the right and expect approximately 400 Hz. Replay the same values from host automation and count plugin-originated writes: expect zero. Close the editor mid-drag and compare gesture begin and end counts. Record the host and automation mode alongside the expected override behavior. [JUCE parameter gestures](https://docs.juce.com/master/classjuce_1_1AudioProcessorParameter.html) · [Ableton automation](https://www.ableton.com/en/manual/automation-and-editing-envelopes/)
