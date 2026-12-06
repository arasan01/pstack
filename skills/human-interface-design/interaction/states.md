# Design states and input behavior

Name the work object and the system that owns each value. Specify its component name, role, value, units, valid inputs, and how each state is shown. Use the [action-effect principle](../../interface-design-principle-make-action-effects-predictable/SKILL.md) for what commits and the [task continuity principle](../../interface-design-principle-preserve-task-continuity/SKILL.md) for what resumes.

| Rename event | Visible behavior | Check |
| --- | --- | --- |
| Begin editing and type | Keep the saved value and the draft separate. Accept input from a Japanese IME. | Press Enter to confirm IME composition. The form does not submit. |
| Commit and wait | Identify the item being saved. Prevent duplicate submissions while the save is pending. | Deliver replies out of order. Check that each reply updates only the item it refers to. |
| Save fails | Keep the draft. Explain why the save failed and offer the next action. | Correct the draft or retry the save without retyping it. |
| Another window updates the target | Detect that the saved value changed while the draft was open. | Before the user chooses **Apply** or **Reload**, check whether they can tell which value each command keeps. |
| Cancel or finish | After cancellation, show the saved value. After a successful save, show the new saved value. Return focus to an available control. | Delete the item. Check that focus moves to a usable target when the original control disappears. |

For an audio parameter, specify when a gesture begins and ends. Define what happens if host automation updates the value during that gesture. Do not assume there is a confirmation button. See [precision controls and meters](../tips/interaction.md).

Keep only states that can occur. Distinguish empty from loading, partial from failed, disabled from read-only, and stale from current. If a control is unavailable, say why and show the next step when recovery is possible. A gain field accepts input in dB and may allow canceling or one undoable commit. A meter reports a measured value and does not accept input.

![Rename form before saving and after a connection failure with Room tone 02 retained and Retry available](../assets/studies/rename.webp)

Compare the form before and after the connection drops. The second form keeps the unsaved draft `Room tone 02`, explains that the connection was lost, and offers **Retry**. Check cancellation and retry separately. **Cancel** restores the original name. One activation of **Retry** sends one save request.
