---
name: interface-design-workflow-build-example
description: "Build or review a runnable example that teaches an interface decision. Research references without changing live services, keep the full task, and verify it locally."
hide: true
---

# Build a worked example

Choose one design decision the reader can verify by doing the work.

## Plan the task

Start with the [design workflow](../interface-design-workflow-design/SKILL.md#prepare-a-new-visual-direction) and the example's own `DESIGN.md`. Open a [task-matched Studio reference](../interface-design-workflow-design/SKILL.md#look-at-worked-examples-before-sketching) for layout and interaction. For an example based on a product, [research that product read-only](../interface-design-workflow-design/SKILL.md#research-a-comparable-product) to learn the workflow and conventions.

For a full app, map the workspaces and how users move between them. Let readers start a task, commit a result, and resume unfinished work after an interruption. List any journeys that the brief leaves out before review. Connect controls to the work they affect. For example, a video trim changes both the picture and timecode. Cancel restores both.

Use sample data or a simulated backend when the task does not need live input. If the example must run without a build, use plain HTML, CSS, and JavaScript. Split files when it makes the link between a control, its state, and its result easier to trace. If readers use `file://`, verify that entry point.

## Assign a collection

For a collection of full apps, assign a project manager to each app. The manager reads [Human interface design](../human-interface-design/SKILL.md), briefs contributors on the user's task, constraints, and earlier corrections, selects principles, and arranges an independent check. Send each contributor the reference image and the layout decision before sketching. Review the sketch with its reference before accepting an implementation. Do not reduce the agreed scope when assigning work.

## Accept one example at a time

Follow the [HTML approval procedure](../interface-design-workflow-design/SKILL.md#agree-on-the-design-direction) before replacing the version readers open. The person accepting the example must perform its key interaction using [`skill:interface-design-workflow-evaluate`](../interface-design-workflow-evaluate/SKILL.md). If the example hides a relationship the task depends on, shows the wrong result, or shows a state readers cannot reach, fix the cause and repeat the check.

Record separately whether the example opens, matches its visual direction, and passes the task and recovery checks. Include the action, expected result, and evidence so readers can repeat the check. Keep a local example that meets the brief even if live behavior cannot be verified. Do not claim that it matches behavior you did not observe.

## Examples of a deciding cue

- **Live DJ:** Change the private headphone feed. Check that the audience output stays visible and unchanged.
- **Seat reservation:** Show which seats are adjacent and what a hold changes before confirmation.
- **Earlier mixer study:** A solid fader cap covers the meters during a drag. The whole strip accepts input. When the cap recedes, the meters remain in place. The [current Monitor Mix](../human-interface-design/designbook/examples/monitor-mix/DESIGN.md#elevation--depth) uses separate zones.
- **Print proof:** Open the native select at minimum width. Check whether the user can reach the control and read its value in [Fold Proof](../human-interface-design/designbook/examples/index.html#app=fold-proof).
- **Spatial editing:** Move the camera, select an object in 3D, and edit it. Check the linked view or measurement. Undo the edit without moving the camera.
