# Design states and input behavior

Before drawing the screen, identify the target, edit buffer, committed value, and state owner. If another surface can change a value mid-edit, specify that event as precisely as a user action.

| Rename event | Visible behavior | Check |
| --- | --- | --- |
| Begin editing and type | Retain the original and draft. Continue accepting composition with a Japanese IME. | Enter to confirm composition must not also submit the form. |
| Commit and wait | Identify the item being saved and prevent duplicate submission. | Out-of-order replies must not update the wrong row. |
| Save fails | Keep the input and explain the cause and available next action. | Correct or retry without retyping. |
| Another window updates the target | Detect conflict between the existing draft and the newly committed value. | Make clear which value Apply or Reload will retain. |
| Cancel or finish | Restore the appropriate committed value and return focus to a meaningful target. | After deletion, focus must not remain on an unusable control. |

Trim this table to the actual task. For an audio parameter, specify gesture begin/end and automation updates from the host in place of a confirmation button. [Precision controls and meters](../tips/interaction.md)

![Rename form before saving and after a connection failure with Room tone 02 retained and Retry available](../assets/studies/rename.webp)

Compare the typed value before submission and after failure. The second form keeps the draft, names the failure and offers Retry. Confirm separately that cancellation restores the original and that retry sends only one save.
