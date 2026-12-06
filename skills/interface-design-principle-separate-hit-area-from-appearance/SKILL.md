---
name: interface-design-principle-separate-hit-area-from-appearance
description: "Use when users miss, overshoot, or hit a neighboring control, especially in dense layouts, flyouts, or touch and pen input. The visible mark does not have to define the hit area."
hide: true
---

# Separate the hit area from the appearance

Give the action a reachable target without enlarging every visible control. Expand the hit area only where it leaves neighboring controls and scroll gestures usable.

- Respect the actual device, input method, and host. Pointer hover can confirm a target before a click; a finger can hide it. Check available space in an expanded menu as well as on the initial screen.
- Keep the target steady during press or drag. If nearby targets cannot be distinguished safely, make room, offer an item selector, or move the detailed adjustment to a separate area.

Approach the target from a likely direction. Try its edge, the nearest neighbor, and a scroll from a nearby gap. Check that the intended target responds, the neighbor stays put, and scrolling does not edit a value.

Use [input and feedback](../human-interface-design/interaction/input-feedback.md#same-parameter-different-acquisition-problem) for host and pointer details. A bigger hit area does not replace [another way to complete the task](../interface-design-principle-provide-equivalent-input-paths/SKILL.md).
