# Design states and input behavior

Before drawing the screen, identify the item the user edits, its draft value, and its last saved value. Name the system that owns the saved value. If another window or system can change the item during editing, specify how the interface responds.

| Rename event | Visible behavior | Check |
| --- | --- | --- |
| Begin editing and type | Keep the saved value and the draft separate. Accept input from a Japanese IME. | Press Enter to confirm IME composition. The form does not submit. |
| Commit and wait | Identify the item being saved. Prevent duplicate submissions while the save is pending. | Deliver replies out of order. Check that each reply updates only the item it refers to. |
| Save fails | Keep the draft. Explain why the save failed and offer the next action. | Correct the draft or retry the save without retyping it. |
| Another window updates the target | Detect that the saved value changed while the draft was open. | Before the user chooses **Apply** or **Reload**, check whether they can tell which value each command keeps. |
| Cancel or finish | After cancellation, show the saved value. After a successful save, show the new saved value. Return focus to an available control. | Delete the item. Check that focus moves to a usable target when the original control disappears. |

Specify only events that can occur in the task. For an audio parameter, specify when a gesture begins and ends. Define what happens if host automation updates the value during that gesture. Do not assume there is a confirmation button. See [precision controls and meters](../tips/interaction.md).

![Rename form before saving and after a connection failure with Room tone 02 retained and Retry available](../assets/studies/rename.webp)

Compare the form before and after the connection drops. The second form keeps the unsaved draft `Room tone 02`, explains that the connection was lost, and offers **Retry**. Check cancellation and retry separately. **Cancel** restores the original name. One activation of **Retry** sends one save request.
