---
name: interface-design-principle-preserve-task-continuity
description: "Use when a user must resume an unfinished task after a layout or window switch, an interruption, or a recoverable failure. Check what they can do next, not only what the screen restores."
hide: true
---

# Preserve task continuity

Name the first action the user should take on return. Keep unfinished input and the context needed for that action with the work object, not the panel that displays it.

- Keep drafts separate from saved values. A change in layout, a retryable failure, or a return to the view is not a request to commit or discard a draft.
- Restore the relevant selection and input destination when the user resumes. Inspect focus or caret position when it determines where the next input goes. Do not restore an old focus target over a more recent deliberate action. If the target no longer exists or the host cannot restore it, show a reachable way to continue.
- Do not restore every earlier view state by default. Keep only what matters to the unfinished task. Honor an explicit cancel, reset, or dismissal.

Start a real edit, interrupt as the user would, then return and enter the next input without repairing focus first. Check that the same object receives it and the draft has not committed early. Separately check what happens if the target disappeared or the user chose another target while restoration was pending.

[Interface Studio's shell](../human-interface-design/designbook/examples/mobile-shell/DESIGN.md#components) does not own app documents or drafts. A window can appear again before its editor restores focus. In the [rename example](../human-interface-design/interaction/states.md), a failed save leaves the draft available for correction or retry rather than changing the saved name.
