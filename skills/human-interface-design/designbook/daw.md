# DAW and audio plugin editors

Let users listen while they adjust sound, try changes, and recall settings exactly. The plugin editor displays host and processor state. It does not own the session.

![FabFilter Pro-Q 4 showing frequency ticks, several selected nodes, and a yellow curve for the combined response](../assets/screenshots/daw.webp)

In FabFilter Pro-Q 4, a node's position on the horizontal axis gives its frequency. The colored band shows that band's response. Where bands overlap, the combined curve shows their net effect. Keep the selected node identifiable even as the spectrum moves. [Screenshot · FabFilter Pro-Q 4](https://www.fabfilter.com/products/pro-q-4-equalizer-plug-in) · [EQ display documentation](https://www.fabfilter.com/help/pro-q/using/eqdisplay)

## Decide what a parameter means

- Define each parameter's stable identity, range, unit, default, step size, normalization mapping, and display format. Use a scale that fits the quantity, such as a logarithmic frequency scale for a wide spectrum. Keep the result consistent across graph controls, keyboard adjustments, and typed input. Before changing a published parameter's identity or mapping, account for saved sessions and automation.
- For frequently adjusted parameters, let users make coarse changes and enter an exact value. Offer fine adjustment and reset where appropriate. Make the label and hit area clear without a tooltip. Choose a knob when space is limited, a fader when people compare or sweep values, and a field when they mostly enter exact values.
- Pair an editable graph handle with a readable value and an equivalent control path. Make measured signals look distinct from editable parameters. The analyzer displays measurements. It does not set control values.
- Keep editor preferences separate from parameters the host can automate and state that belongs in presets. Follow host and format conventions for parameter updates and for starting and ending gestures. Specify what updates the editor during automation playback, user gestures, preset loads, and session restores. Use the host's rules for manual override and automation resume. Do not track a separate automation mode in the editor.

## Work within the host

Sizing, display scale, focus, and automation depend on the host, plugin format, SDK, and supported OS versions. Test the editor at its minimum size, on a HiDPI display, and with resizing disabled or restricted. Type in a focused field and check that the input does not toggle transport. With no input active, check that host shortcuts still work. Reopen the editor and the session. Open multiple plugin instances and verify that editor state from one instance does not affect another.

Keep drawing and other UI work out of the audio callback. Pass measurements to the UI through a bounded, real-time-safe mechanism. If the processor delivers measurements faster than the UI can display them, combine display updates on the UI side. Preserve the events or extreme values that users need. Under audio load, close and reopen the editor. Check the impact on CPU use or frame time.

**Parametric EQ example.** Drag a band handle for a coarse adjustment. Enter an exact frequency or gain in the corresponding field. Where the host expects continuous automation gestures, the drag produces one gesture. During envelope playback, the handle and field show the current value. The spectrum remains distinct from the response curve and the controls.

Sources: [Ableton automation and envelopes](https://www.ableton.com/en/manual/automation-and-editing-envelopes/), [FabFilter Pro-Q display and workflow](https://www.fabfilter.com/help/pro-q/using/eqdisplay), [Pro-Q resizing and scaling](https://www.fabfilter.com/help/pro-q/using/fullscreenandresize), and [JUCE parameter API](https://docs.juce.com/master/classjuce_1_1AudioProcessorParameter.html). The JUCE API illustrates the parameter contract. It does not require you to use JUCE.

## Host updates during an EQ drag

On a 20 Hz to 20 kHz axis that is 600 logical pixels wide, the frequency in Hz is `f = 20 × 1000^(x/600)`. Here `x` is the distance from the left edge in logical pixels. At 200 px, the frequency is 200 Hz. At 400 px, it is 2 kHz. An octave spans about 60.2 px, so dragging 60 px to the right within the axis nearly doubles the frequency at any starting point. A linear scale with 10,010 Hz at its center would crowd low-frequency handles on the left. The graph maps coordinates to frequency. The host normalizes the parameter separately. Applying the graph formula to an existing stored parameter could change how saved sessions sound.

| Event | Expected UI and host behavior |
| --- | --- |
| Automation supplies 1 kHz. | Update the display. Do not report a user edit to the host. |
| Grab the handle and move it to 2 kHz. | Begin one gesture and report the changes as user edits. Do not start another gesture when the editor receives a notification of its own change. |
| An external update arrives during the drag. | Follow the host's automation mode. Show the effective value in the graph and field. Do not let a local override persist indefinitely without telling the user. |
| Release the handle or lose pointer capture. | End the active gesture exactly once. Display the accepted value. Never draw into a closed editor from a callback. |
| Type `12` into the field during playback. | Keep unfinished input separate from the playback value so automation does not overwrite it. **Escape** discards the input and displays the current host value. |

**Retest the mapping and gesture.** Enter 200 Hz. Verify that the handle is one-third of the way across the graph. Drag it about 60 px to the right and check for approximately 400 Hz. Replay the same values through host automation and verify that the plugin sends zero parameter writes. Close the editor mid-drag and compare the gesture start and end counts. Record the host, automation mode, and expected override behavior. [JUCE parameter gestures](https://docs.juce.com/master/classjuce_1_1AudioProcessorParameter.html) · [Ableton automation](https://www.ableton.com/en/manual/automation-and-editing-envelopes/)
