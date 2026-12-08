# Worked design decisions

These examples apply the [interface design principles](../SKILL.md#interface-design-principles) to a task. The principles themselves are in the main skill.

Sources: [NN/g usability heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/), [Apple accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility), and [WCAG 2.2](https://www.w3.org/TR/WCAG22/).

## Derive a workspace from a rehearsal move

Suppose the brief says only "design a rehearsal-room scheduler." For this sketch, assume the person at the desk is moving an existing session on the same day. Finding a room for a new group with unknown equipment needs would be a different task. Keep this assumption in the design notes, not in a welcome message.

**Start with the records.** The quartet has Studio 3 at 13:00 for 45 minutes. It asks for a 14:00 start. Studio 1 and Studio 2 are both empty at 14:00. The next booking in Studio 1 starts at 14:30. The next one in Studio 2 starts at 15:00. A count of free rooms, a green dot beside each name, or a list of start times would give the same answer for both rooms. None tells the scheduler whether the quartet can finish.

**Draw the necessary relationship.** Give each room a lane on the same time ruler. Draw each booking between its own start and end. Keep the source booking in place and show the proposed 14:00–14:45 interval in the destination lane. A hatched overlap in Studio 1 covers only the last 15 minutes. Studio 2 leaves a gap before its next session. The interval and the next booking are independent records; do not derive both from a `conflict` flag. The visual model borrows the alignment of tracks in [Beat Grid](../designbook/examples/beat-grid/DESIGN.md#layout), not its instruments, transport, or colors.

**Place the action where the decision happens.** Let the scheduler move the proposed interval by dragging or choosing the room and start time. Selecting Studio 1 leaves the source booking intact. Identify the conflicting booking and time beside the proposed move. Studio 2 permits **Move rehearsal**. After commitment the quartet occupies Studio 2 at 14:00 and its previous slot is vacant. Undo returns that booking only. At compact width, show the relevant times first or scroll the ruler with the room labels pinned. Do not replace interval lengths with a stack of room cards.

**Write what remains to be read.** The date controls which bookings are visible. The room names label the lanes. The quartet's name identifies the moving booking. Its exact time is useful during positioning. These belong in the app. "Schedule overview," "Coordinate your studio spaces," and a caption explaining why lanes share an axis do not. Omit the header row they would occupy. If the operator cannot see why Studio 1 fails with the proposed interval selected, add the actual conflict, for example "Trio starts at 14:30." Do not add a permanent paragraph explaining how to move any booking.

This arrangement fits a scheduler comparing intervals. If the job were checking a musician into a known rehearsal, a searchable list with time, room, and participant name could be faster. The same rooms do not require the same opening view.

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
