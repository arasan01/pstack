# Design states and input behavior

Before drawing the screen, name the item being edited, the draft, the last saved value, and the system that owns the saved value. If another window or system can change the item during editing, specify how the interface responds.

| Rename event | Visible behavior | Check |
| --- | --- | --- |
| Begin editing and type | Keep the saved value and the draft separate. Accept input from a Japanese IME. | Press Enter to confirm IME composition. The form does not submit. |
| Commit and wait | Identify the item being saved. Prevent duplicate submissions while the save is pending. | Deliver replies out of order. Each reply updates only its own item. |
| Save fails | Keep the draft. Explain why the save failed and offer the next action. | Correct the draft or retry the save without retyping it. |
| Another window updates the target | Detect that the saved value changed while the draft was open. | Before choosing **Apply** or **Reload**, the user can tell which value each command keeps. |
| Cancel or finish | After cancel, show the saved value. After a successful save, show the new value. Return focus to an available control. | If the original control is gone because the item was deleted, focus moves to a usable target. |

Use only events that can occur in the task. For an audio parameter, specify when a gesture begins and ends and what happens when host automation updates the value during the gesture. Do not assume there is a confirmation button. [Precision controls and meters](../tips/interaction.md).

![Rename form before saving and after a connection failure with Room tone 02 retained and Retry available](../assets/studies/rename.webp)

Compare the form before and after the connection drops. The second form keeps `Room tone 02`, explains that the connection was lost, and offers **Retry**. Check cancellation and retry separately. **Cancel** restores the original name. One activation of **Retry** sends one save request.
