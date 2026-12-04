# DAW and audio plugin editors

Design for listening, fast experimentation, and exact recall. The plugin editor is one view of host and processor state, not the owner of the session.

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
