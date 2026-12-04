# Choosing controls and specifying their behavior

| Task | Why this control fits | Behavior to settle before implementation |
| --- | --- | --- |
| Choose one of several options | Radio buttons expose the choices for comparison. A menu works for a longer list used infrequently. | Initial value, whether no selection is valid, and whether changes apply immediately or on confirmation. |
| Toggle a setting | A switch suits an immediate change. Checkboxes can collect several settings for one Apply action. Follow the target OS conventions. | Recovery after failure, pending state, and an affirmative label that reads naturally in both states. |
| Edit several items | Let users select records in a table. Put the selection count and scope beside the command. | Selection after filtering, mixed values, and the unit of undo. |
| Adjust a continuous value | Faders support comparison across channels, knobs save space, and fields support exact entry. | Units, range, step, default, coarse and fine adjustments, and how typing commits or cancels. |
| Require a decision to continue | Use a dialog when the underlying task must wait for an answer. | Initial focus, Escape, consequences of destructive actions, and focus after dismissal. |
| Notify the user | A transient notice suits completion while work continues. Keep actionable failures near the affected item. | Announcement frequency, retry, and where to find the result after the notice disappears. |

**Example.** If a reconnecting input device appears to have zero gain, an operator may raise its fader. Show connection state as a device property. Specify independently whether gain can be edited and when the last value was observed. Exercise disconnection, recovery, and replacement by a different device with the same name.

## Predicting the result of a routing change

In a 4-input by 4-output matrix, columns A–D and rows 1–4 give little indication of signal direction, even if users know what a lit cell means. Label rows with the source port and columns with the destination bus. Focusing a cell should reveal “Input Mic 2 to broadcast bus, disconnected.” Retain both headers when the matrix scrolls horizontally.

![Source-by-destination matrix with Mic 2 to Broadcast pending while other routes remain on or off](../assets/studies/routing.webp)

Follow Mic 2 across to Broadcast. The cell says Pending and the status line repeats both endpoints. Compare it with the confirmed Playback route in the same column. If a retry is needed, keep its target this specific.

If the device acknowledges changes asynchronously, coloring a cell as connected on press obscures the difference between disconnected, pending, and confirmed. Mark that cell as pending and update it on acknowledgment. On failure, restore its previous state and offer a retry naming both endpoints. Match replies to their individual requests even if another cell changes meanwhile.

**Selection criterion.** A matrix earns its density when operators repeatedly ask both “Where does this input go?” and “What feeds this bus?” For initial setup of one input, a form that holds its name in view and lists destinations can reduce targeting errors. If both views exist, disconnect a route in one and check how it appears in the other.
