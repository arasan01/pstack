# Motion, continuity, and interruption

![Before and after moving Room tone down in a queue: the selected item moves from position two to three while Interview moves up](../assets/appearance/motion.webp)

The selected object is the recording named Room tone. Its position changes from two to three. If the highlight stays painted on row two throughout the change, it appears that Interview became selected. Tie focus and selection to item identity. When motion is enabled, carry the recording and its selection treatment together while the displaced neighbor moves into the gap. The two frames show the endpoints; use a running prototype to judge the path and timing.

| Event | What motion can explain | What must survive interruption |
| --- | --- | --- |
| Expand an inspector | The new controls belong to this selection. Reveal from the owning edge while keeping the selected item visible. | Moving to another item midway must produce the new inspector with the correct name and controls. |
| Reorder a queue | The same objects persist in a different order. Keep text readable and the drop location identifiable. | Rapid moves and undo operate on stable IDs. Keyboard focus returns to the moved item at its latest position. |
| Begin a slow save | A local pending indicator associates work with the item just submitted. | A quick acknowledgment must not be held back for a decorative animation. A failed save retains the draft and retry path. |
| Report a live level | A peak marker can remain long enough to inspect while the current level falls. | Pausing, disconnecting, or a change of source must leave no ambiguity about whether the held reading is current. |

**Choose timing by input.** Direct manipulation needs the object to track the hand. An easing curve that trails a fader changes the apparent relationship between position and value. When motion follows a discrete command, a short transition can communicate origin and destination. Try rapid reversal while it is in flight. Rebase the animation on the current presentation and resolve to the latest model state. Avoid replaying a queue of obsolete transitions after the user has stopped.

**Reduced motion.** For the queue, apply the new order immediately, keep the row selected, and expose “Room tone, position 3 of 3” to the relevant assistive output. The new location and result should be understandable with movement disabled. For complex screen replacement preserve a meaningful heading and focus destination. A busy indicator needs text or state semantics while progress is indeterminate; reserve numeric percentages for measurable progress.

**Acceptance sequence.** Reorder twice, undo before the last move settles, change selection, then repeat by keyboard with reduced motion enabled. Inspect a screen recording for identity swaps, a focus trace for the final target, and the underlying queue for the exact order. A beautiful transition that commits twice is a functional defect.
