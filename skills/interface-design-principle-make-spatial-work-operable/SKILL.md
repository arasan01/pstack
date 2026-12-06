---
name: interface-design-principle-make-spatial-work-operable
description: "Use when a task depends on depth, geometry, camera, scale, or a sightline. Make the spatial view part of the work, and show what a spatial action changes in related views."
hide: true
---

# Make spatial work operable

Name the task that needs a spatial view. Let the user do that work in the view, such as inspecting a sightline or moving an object. A model that only rotates cannot support inspection or editing when those are the task.

- Give the user enough orientation to understand scale, direction, occlusion, and the selected object. Offer a way to recover orientation without resetting the work.
- Link the spatial result to the view that is best for precision or comparison, such as a plan, axis, inspector, or measurement. Keep object identity consistent between views.
- Decide which gestures inspect the view and which change the object. Use [`skill:interface-design-principle-make-action-effects-predictable`](../interface-design-principle-make-action-effects-predictable/SKILL.md) to separate view changes from edits.

Perform the actual spatial task. For editing, change the view, select the object in that view, make an edit, see its effect in a linked view, and undo without resetting the camera. For inspection, compare two viewpoints and verify that the inspection does not place an item or confirm a choice.

See [spatial workspace studies](../human-interface-design/designbook/workspace-families.md#edit-an-object-in-context) and the [seat viewpoint example](../human-interface-design/designbook/examples/seat-plan/DESIGN.md#layout).
