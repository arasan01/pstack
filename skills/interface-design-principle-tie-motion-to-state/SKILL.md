---
name: interface-design-principle-tie-motion-to-state
description: "Use for transitions, drag feedback, reorder, progression, and reduced motion. Animate the change in the real object or state, and keep the result understandable without animation."
hide: true
---

# Tie motion to state

Name what the movement explains: where an item went, which layer opened, or which action is still pending. Move the cue with the object it describes. Do not animate a result that has not happened.

- Follow a direct gesture without making the control lag behind the input. Use a transition for a discrete change when it helps users follow the result. Do not delay the command or its acknowledgment until decoration finishes.
- Let a newer action interrupt an older transition. Settle on the latest state. Keep selection and focus associated with the item, not its old position.
- With reduced motion, deliver the same result, selection, and feedback without relying on movement. Keep motion that is necessary to the task distinct from ornament.

Run the action, reverse or interrupt it, and repeat with reduced motion. Check the resulting state and focus separately from the animation. A good-looking recording does not prove that the command ran once.

See [motion and interruption](../human-interface-design/visual-design/motion.md) for queue, save, and level examples.
