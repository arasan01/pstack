---
name: interface-design-workflow-build-example
description: "Build or review a runnable example that teaches an interface decision. Research references without changing live services, keep the full task, and verify it locally."
hide: true
---

# Build a worked example

Choose what readers should learn by using the example. If the brief calls for a full app, keep the full journey. Use the design lesson to decide what to explain, not what to cut.

## Plan the task

Use the [four design steps](../human-interface-design/SKILL.md#design-and-build-an-interface) with the example's own `DESIGN.md`. Before choosing the layout, [compare current products](../interface-design-workflow-study-reference/SKILL.md#research-a-named-product) on the main task. Name the interaction worth imitating and one reason not to copy the whole screen.

Give the example its own subject, records, and actions. A different title over the same sample data teaches nothing about the new task. Include a case that defeats an obvious shortcut. For example, two adjacent seats on a chart may be separated by an aisle. Derive adjacency from row and aisle geometry, not consecutive seat numbers.

For a full app, map how users move between workspaces. Let readers start the task, commit a result, and resume after an interruption. List any journeys outside the brief before review. Connect each control to its result. A video trim changes both the picture and the timecode. Cancel restores both.

Use local sample data or a simulated backend when the task does not need live input. If the example must run without a build, use plain HTML, CSS, and JavaScript. Split files when that makes the link between an input, its state, and its result easier to trace. If readers use `file://`, verify that entry point.

## Assign a collection

When native delegation allows a team per app, assign one project manager per app, including the first. Give each manager the brief, prior decisions, corrections, and the journey to preserve. Managers coordinate implementers, check the reference study and sketches, and arrange independent checks. Do not assign them implementation work. Each designer and implementer reads `skill:human-interface-design` and gets the same task, contrasting cases, and host constraints. If nesting is unavailable, coordinate the work directly without inventing a manager.

## Check one example at a time

Use [`skill:interface-design-workflow-review-preview`](../interface-design-workflow-review-preview/SKILL.md) before replacing the example readers open. Follow [`skill:interface-design-workflow-evaluate`](../interface-design-workflow-evaluate/SKILL.md) to perform the task and check appearance. If the brief requires visual fidelity to a named product, inspect the equivalent state in that product. A similar Studio example does not establish that match.

Record whether the example opens, meets the visual standard, and passes task and recovery checks. Repeat failed checks after a fix. Keep a local example that meets the brief even if you cannot verify a live product. Do not claim parity with behavior you did not observe.

## Keep the lesson with its evidence

In the example's existing guide, show readers which record to open, what to try, what changes, and what must not change. Link to the working entry and the code that owns the behavior. Keep visual decisions in `DESIGN.md`. Do not put the walkthrough in the app.

A result from one example belongs to that example. Before recommending a pattern across tasks, try it in a different context and describe a case where it fails. If the evidence conflicts, narrow the recommendation. Update shared guidance only when that work is in scope. Never turn a local preference into a platform rule.

## Examples of a deciding cue

- **Live DJ:** Change the private headphone feed. Check that the audience output stays visible and unchanged.
- **Seat reservation:** Show which seats are adjacent and what a hold changes before confirmation.
- **Earlier mixer study:** A solid fader cap covers the meters during a drag. The whole strip accepts input. When the cap recedes, the meters remain in place. The [current Monitor Mix](../human-interface-design/designbook/examples/monitor-mix/DESIGN.md#elevation--depth) uses separate zones.
- **Print proof:** Open the native select at minimum width. Check whether the user can reach the control and read its value in [Fold Proof](../human-interface-design/designbook/examples/index.html#app=fold-proof).
- **Spatial editing:** Move the camera, select an object in 3D, and edit it. Check the linked view or measurement. Undo the edit without moving the camera.
