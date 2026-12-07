# Worked design decisions

These examples apply the [interface design principles](../SKILL.md#interface-design-principles) to a task. The principles themselves are in the main skill.

Sources: [NN/g usability heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/), [Apple accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility), and [WCAG 2.2](https://www.w3.org/TR/WCAG22/).

## Build the screen around the decision the user needs to make

"Add tags, search, and preview to the recordings list" does not identify a decision. In this example the task is: "Send the take immediately after the missed entrance in yesterday's rehearsal." The user remembers the day, sequence, and opening sound, not the filename.

| Question during the task | Evidence needed | Consequence for the screen |
| --- | --- | --- |
| Which recording day? | Date, venue, and session name | Group recordings by session. Pair **Yesterday** with the calendar date so the session is still identifiable tomorrow. |
| How does this differ from the adjacent take? | Recording order, duration, and sound | Preserve the recording order after filtering. Keep the list position while the user auditions a take. |
| Which take will be sent? | The selected take and the take currently playing | Distinguish playback from the selection. Show the name and duration of the take the user will send. |
| Can I resume after interruption? | Last take compared and playback position | Return to that part of the recording session with the chosen filters and take available. |

If auditioning a take opens its detail view, users have to return to the list to audition another. Inline playback avoids that step, but a touch user may open a take or start playback by accident. A search task that gives the user a date and filename misses that tradeoff. Use takes with similar names and durations but different opening sounds. Ask the user to select another take while one is playing, then complete the send. Check which take the user expects to send and which one the interface sends.

![OBS Studio Mode with a break card in preview and another scene in program](../assets/screenshots/obs.webp)

In the OBS Studio Mode capture, the break card is in preview and a different scene is live. Before arranging the controls, ask what the operator needs to know: "Which picture will reach the audience if I transition now?" Keep both the preview and the live scene visible. [OBS Project](https://obsproject.com/kb/obs-studio-overview).

## Carry one principle through all four passes

In [Monitor mix](../designbook/examples/index.html#app=monitor-mix), stop Music from reaching Broadcast without muting the track. Use the [action-effect principle](../SKILL.md#make-action-effects-predictable) at each pass. Hold the same intended result throughout: Music stays on Master and Speech stays on Broadcast.

| Pass | Decision | Check |
| --- | --- | --- |
| Work | Disconnect one send, not the entire track or the entire broadcast. | The selected Music meter still registers. Music still reaches Master and Speech still reaches Broadcast. |
| Workspace | Name the selected source and destination beside the routing controls. | At the minimum width, trace Music to its Broadcast switch without reading another strip. |
| Behavior and access | Focus can move to **Music to Broadcast send** without changing the send. | Use the keyboard to focus the switch and activate it twice. Only that send disconnects and reconnects. |
| Visual and motion cues | Remove the disconnected cable without dimming the source meter. Keep the focus outline distinct from the switch state. | Without relying on color, distinguish a connected send at zero from a disconnected send. |

If disconnecting a send also stops Music from reaching Master, fix the state change before changing any colors. If the right send stops but the operator cannot tell which one, check the grouping before strengthening the cue. Replay the same disconnect and reconnect sequence after each change.
