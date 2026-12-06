# Foundations

## Choose a principle for the decision

Read the principle that answers your open decision. Carry its check into later passes where it still applies.

| What needs a decision? | Read |
| --- | --- |
| Which workspaces, tools, and evidence belong together for the task? | [`skill:interface-design-principle-organize-around-the-work`](../../interface-design-principle-organize-around-the-work/SKILL.md) |
| Which object does an action affect, when, and with what side effects? | [`skill:interface-design-principle-make-action-effects-predictable`](../../interface-design-principle-make-action-effects-predictable/SKILL.md) |
| What should the user be able to do next after a switch, interruption, or failure? | [`skill:interface-design-principle-preserve-task-continuity`](../../interface-design-principle-preserve-task-continuity/SKILL.md) |
| Can users acquire this target without hitting its neighbor or stealing a scroll gesture? | [`skill:interface-design-principle-separate-hit-area-from-appearance`](../../interface-design-principle-separate-hit-area-from-appearance/SKILL.md) |
| Can users complete the same task with the supported input methods? | [`skill:interface-design-principle-provide-equivalent-input-paths`](../../interface-design-principle-provide-equivalent-input-paths/SKILL.md) |
| What should catch the eye first, and is everything required still readable? | [`skill:interface-design-principle-prioritize-decision-cues`](../../interface-design-principle-prioritize-decision-cues/SKILL.md) |
| What layer, control position, or physical relation should the material explain? | [`skill:interface-design-principle-make-material-explain-structure`](../../interface-design-principle-make-material-explain-structure/SKILL.md) |
| What can the user tell from the movement, and what happens when they interrupt it? | [`skill:interface-design-principle-tie-motion-to-state`](../../interface-design-principle-tie-motion-to-state/SKILL.md) |
| What work can the user perform in the spatial view? | [`skill:interface-design-principle-make-spatial-work-operable`](../../interface-design-principle-make-spatial-work-operable/SKILL.md) |

Read both action effects and continuity if a task can change the right object but resume in the wrong place. For an appearance-only change, reopen a behavior decision only if the design would change the task.

## Start with the decisions users make

Write the user's task and how they know it is complete. For example: "Find the noisy source and mute only that channel while the current scene remains live." Walk the task once as a newcomer and once as a frequent user under pressure.

| Supporting concept | Where to apply it |
| --- | --- |
| Recognition over recall | In [findability](findability.md), start with clues the user recognizes rather than requiring them to recall a filename or mode. |
| Proximity and similarity | In [composition](../visual-design/composition.md#budget-space-by-relationship), relate labels, units, and values using spacing and alignment. |
| Choice and familiarity | In [density](../visual-design/density-direction.md#choose-density-for-familiarity-and-frequency), compare how novice and frequent users find the same command. Do not use the Hick–Hyman law to hide items users need to compare. |
| Progressive disclosure | In a [narrow layout](../visual-design/density-direction.md#spend-density-where-it-buys-simultaneous-visibility), defer setup details while keeping evidence needed for the current decision. |

Use [interaction states](../interaction/states.md) to map the component's actual values, input events, and cues.

## Make access part of the primary path

Use the [input-path principle](../../interface-design-principle-provide-equivalent-input-paths/SKILL.md) for supported input and assistive technology. Record spoken or exposed state changes without announcing every meter sample.

Test Japanese and long translated labels, bidirectional text where supported, localized decimal input, and reduced motion on the target platform. Apply the relevant platform guidance and web standard. A threshold in CSS pixels does not translate directly to iOS points, Android dp, or host editor pixels.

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

In [Monitor mix](../designbook/examples/index.html#app=monitor-mix), stop Music from reaching Broadcast without muting the track. Use the [action-effect principle](../../interface-design-principle-make-action-effects-predictable/SKILL.md) at each pass. Hold the same intended result throughout: Music stays on Master and Speech stays on Broadcast.

| Pass | Decision | Check |
| --- | --- | --- |
| Work | Disconnect one send, not the entire track or the entire broadcast. | The selected Music meter still registers. Music still reaches Master and Speech still reaches Broadcast. |
| Workspace | Name the selected source and destination beside the routing controls. | At the minimum width, trace Music to its Broadcast switch without reading another strip. |
| Behavior and access | Focus can move to **Music to Broadcast send** without changing the send. | Use the keyboard to focus the switch and activate it twice. Only that send disconnects and reconnects. |
| Visual and motion cues | Remove the disconnected cable without dimming the source meter. Keep the focus outline distinct from the switch state. | Without relying on color, distinguish a connected send at zero from a disconnected send. |

If disconnecting a send also stops Music from reaching Master, fix the state change before changing any colors. If the right send stops but the operator cannot tell which one, check the grouping before strengthening the cue. Replay the same disconnect and reconnect sequence after each change.
