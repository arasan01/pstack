# Motion, continuity, and interruption

Use the [motion principle](../../interface-design-principle-tie-motion-to-state/SKILL.md) to decide whether to animate. These examples show what to inspect during a transition and after it is interrupted.

![Room tone moves from second to third in the queue and stays selected. Interview moves up.](../assets/appearance/motion.webp)

The selected recording, Room tone, moves from second to third. If the highlight stays on the second row, Interview appears selected instead. Keep focus and selection attached to the recording rather than its position. When motion is enabled, move Room tone and its highlight together as Interview moves up. The images show the start and end positions. Use a running prototype to inspect the movement and timing.

| Event | What motion can explain | What must survive interruption |
| --- | --- | --- |
| Expand an inspector | Expand the inspector from the edge next to the selected item and keep that item visible. | If the user selects another item during the transition, show the new item's name and controls. |
| Reorder a queue | Move the existing items. Keep the text readable and the drop location visible. | Apply rapid moves and undo to stable item IDs. Return keyboard focus to the moved item at its latest position. |
| Begin a slow save | Show a pending indicator beside the item the user submitted. | Acknowledge the request without waiting for the animation to finish. If the save fails, keep the draft and offer a retry. |
| Report a live level | Hold the peak marker long enough to inspect after the current level falls. | After a pause, disconnect, or source change, make clear whether a held peak belongs to the current source and session. |

**Timing by input.** While users drag a fader, update its position as the pointer or finger moves. Avoid easing that makes the fader lag. After a discrete command, a short transition can show where an item moved. Test what happens when the user reverses the command before the transition ends. Start the next transition from the current on-screen position. End it at the position set by the latest command. Do not replay old transitions after the user stops.

**Reduced motion.** In the queue, apply the new order immediately and keep the moved row selected. Make "Room tone, position 3 of 3" available to assistive technology. The new position and selection should be clear without movement. When replacing a screen, preserve a meaningful heading and focus destination. If progress is indeterminate, use text or an accessible state to identify the pending work. Show a percentage only when you can measure progress.

**Acceptance sequence.** Reorder an item twice. Undo before the second move settles, then change selection. Repeat by keyboard with reduced motion enabled. Check the recording to see whether selection follows the item. Check the focus trace for the final target and the queue state for the exact order. An animation that looks correct can still apply a command twice.
