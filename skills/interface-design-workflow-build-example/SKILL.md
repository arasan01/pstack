---
name: interface-design-workflow-build-example
description: "Build or review a runnable example that teaches an interface decision. Research references without changing live services, keep the full task, and verify it locally."
hide: true
---

# Build a worked example

Choose what readers should learn by using the example. If the brief calls for a full app, keep the full journey. Use the design lesson to decide what to explain, not what to cut.

## Plan the task

Follow the [main design workflow](../human-interface-design/SKILL.md#design-and-build-an-interface) with the example's own `DESIGN.md`. When the brief names another product, use [`skill:interface-design-workflow-study-reference`](../interface-design-workflow-study-reference/SKILL.md) to research that product without changing it.

For a full app, map how users move between workspaces. Let readers start the task, commit a result, and resume after an interruption. List any journeys outside the brief before review. Connect each control to its result. A video trim changes both the picture and the timecode. Cancel restores both.

Use local sample data or a simulated backend when the task does not need live input. If the example must run without a build, use plain HTML, CSS, and JavaScript. Split files when that makes the link between an input, its state, and its result easier to trace. If readers use `file://`, verify that entry point.

## Assign a collection

For a collection of full apps, assign a project manager to each app. Give the manager [`skill:human-interface-design`](../human-interface-design/SKILL.md), the user brief, and earlier corrections. The manager briefs implementers, checks their reference study before clearing them to build, reviews their sketches, and arranges an independent check. Keep the agreed scope when assigning work.

## Accept one example at a time

Use [`skill:interface-design-workflow-review-preview`](../interface-design-workflow-review-preview/SKILL.md) before replacing the example readers open. The person accepting the example uses [`skill:interface-design-workflow-evaluate`](../interface-design-workflow-evaluate/SKILL.md) to perform the task and check appearance. If the brief requires visual fidelity to a named product, inspect the equivalent state in that product. A similar Studio example does not establish that match.

Record whether the example opens, meets the visual standard, and passes task and recovery checks. Repeat failed checks after a fix. Keep a local example that meets the brief even if you cannot verify a live product. Do not claim parity with behavior you did not observe.

## Examples of a deciding cue

- **Live DJ:** Change the private headphone feed. Check that the audience output stays visible and unchanged.
- **Seat reservation:** Show which seats are adjacent and what a hold changes before confirmation.
- **Earlier mixer study:** A solid fader cap covers the meters during a drag. The whole strip accepts input. When the cap recedes, the meters remain in place. The [current Monitor Mix](../human-interface-design/designbook/examples/monitor-mix/DESIGN.md#elevation--depth) uses separate zones.
- **Print proof:** Open the native select at minimum width. Check whether the user can reach the control and read its value in [Fold Proof](../human-interface-design/designbook/examples/index.html#app=fold-proof).
- **Spatial editing:** Move the camera, select an object in 3D, and edit it. Check the linked view or measurement. Undo the edit without moving the camera.
