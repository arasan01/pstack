# Foundations

## Start with the decisions users make

Write one sentence that says what the user must do and how to tell when the task is complete. For example: "Find the noisy source and mute only that channel while the current scene remains live." Walk through the task as a first-time user, then as a user repeating it under pressure. Identify where the user navigates, selects an item, edits a value, and commits the change. Do not assign all four jobs to a click whose effect the user cannot predict.

| Principle | Apply when | Design move | Check |
| --- | --- | --- | --- |
| Recognition over recall | Several objects, modes, or steps compete for attention. | Keep the scope, selection, and next action visible. Place units beside values and labels beside controls. | Interrupt the task. On return, check whether the user can identify the active mode and resume. |
| Proximity and similarity | Users scan several controls or values together. | Align items within each group and leave more space between groups. Distinguish similar controls that affect different objects. | Check whether the user finds the right control without reading every label. |
| Target acquisition | Users aim at nearby controls, repeat actions, or use touch. | Increase the hit area or spacing. Move repeated actions closer to the work. Use Fitts's law to compare distances and hit areas, not to prescribe one size. | Record wrong-target actions at the intended size and on the intended device. |
| Choice and familiarity | One menu serves first-time and frequent users. | Group commands by task or object. Keep locations stable and show expert shortcuts. Do not use the Hick–Hyman law to justify hiding an option users compare often. | Watch a first-time user find the command and an experienced user invoke it repeatedly. |
| Progressive disclosure | Users need details only after a choice or in uncommon workflows. | Hide configuration details that do not affect the current decision. Keep information that prevents the wrong action or lets users check the result. | Check that users can still see the selection, active mode, and consequences. |
| Error prevention and recovery | A mistake costs time or affects another person or live output. | Prefer a constraint, preview, or undo. Ask for confirmation if an irreversible effect is otherwise unclear. | Make the most likely mistake and try to recover. |

## Specify a component as behavior

Record what the component affects and what name and role it has. Describe how the component shows its state on screen and reports it to assistive technology. Specify the value, units, valid inputs, and input methods. Say where focus enters and goes next, when an edit commits, and how the user can recover. In a gain field, for example, a user might see dB, type a value, press Escape to cancel, or commit one undoable edit. The meter beside the field reports a value. It does not accept input.

Specify only states that can occur. Distinguish empty from loading, partial from failed, disabled from read-only, stale from current, and draft from committed. Keep useful context when a request fails or the user retries it. If a control is unavailable, explain why and show how to recover if a recovery path exists.

## Make access part of the primary path

Expose the control's name, role, value, and state to assistive technology. Use semantic controls or the platform accessibility APIs. Check text contrast, visible focus, keyboard order, and cues that work without color. Confirm the layout still works with zoom or larger text. If users must manipulate an item, offer a way to do it without dragging or gestures. Communicate changes of state without announcing every meter sample.

Test Japanese and long translated labels, bidirectional text where supported, localized decimal input, and reduced motion on the target platform. Apply the relevant platform guidance and web standard. A threshold in CSS pixels does not translate directly to iOS points, Android dp, or host editor pixels.

Sources: [NN/g usability heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/), [Apple accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility), and [WCAG 2.2](https://www.w3.org/TR/WCAG22/).

## Build the screen around the decision the user needs to make

"Add tags, search, and preview to the recordings list" does not say what users need to compare. Reconstruct a specific task: "Send the take immediately after the missed entrance in yesterday's rehearsal." The user remembers the day, sequence, and opening sound, not the filename. Let the user filter by day, see the takes in order, and audition the same passage across candidates. Show which take will be sent before the user sends it.

| Question during the task | Evidence needed | Consequence for the screen |
| --- | --- | --- |
| Which recording day? | Date, venue, and session name | Group recordings by session. Pair **Yesterday** with the calendar date so the session is still identifiable tomorrow. |
| How does this differ from the adjacent take? | Recording order, duration, and sound | Preserve the recording order after filtering. Keep the list position while the user auditions a take. |
| Which take will be sent? | The selected take and the take currently playing | Distinguish playback from the selection. Show the name and duration of the take the user will send. |
| Can I resume after interruption? | Last take compared and playback position | Decide which filters, selection, and playback position to restore. |

If auditioning a take opens its detail view, users have to return to the list to audition another. Inline playback avoids that step, but a touch user may open a take or start playback by accident. A search task that gives the user a date and filename misses that tradeoff. Use takes with similar names and durations but different opening sounds. Ask the user to select another take while one is playing, then complete the send. Check which take the user expects to send and which one the interface sends.

![OBS Studio Mode with a break card in preview and another scene in program](../assets/screenshots/obs.webp)

In the OBS Studio Mode capture, the break card is in preview and a different scene is live. Before arranging the controls, ask what the operator needs to know: "Which picture will reach the audience if I transition now?" Keep both the preview and the live scene visible. [OBS Project](https://obsproject.com/kb/obs-studio-overview).

## Carry one principle through all four passes

In [Monitor mix](../designbook/examples/index.html#app=monitor-mix), stop Music from reaching Broadcast without muting the track. Apply **recognition over recall** at each pass. Show the operator which signal they are looking at and where it stops.

| Pass | Decision | Check |
| --- | --- | --- |
| Work | Disconnect one send, not the entire track or the entire broadcast. | The selected Music meter still registers. Music still reaches Master and Speech still reaches Broadcast. |
| Workspace | Name the selected source and destination beside the routing controls. | At the minimum width, trace Music to its Broadcast switch without reading another strip. |
| Behavior and access | Focus can move to **Music to Broadcast send** without changing the send. | Use the keyboard to focus the switch and activate it twice. Only that send disconnects and reconnects. |
| Visual and motion cues | Remove the disconnected cable without dimming the source meter. Keep the focus outline distinct from the switch state. | Compare focused, connected, and disconnected states without relying on color. |

If disconnecting a send also stops Music from reaching Master, fix the state change before changing any colors. If the right send stops but the operator cannot tell which one, check the grouping before strengthening the cue. Replay the same disconnect and reconnect sequence after each change.
