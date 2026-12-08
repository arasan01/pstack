---
name: interface-design-workflow-study-reference
description: "Study a design reference before sketching or implementation. Operate a comparable worked example, read its source, and use the parts of its design that fit the new task. Research live products without changing them."
hide: true
---

# Study a design reference

Finish the study before sketching or starting implementation. A reference study does not authorize a redesign.

## Operate a worked example

1. Pick a runnable example from the [catalog by task](../human-interface-design/designbook/catalog.md#choose-a-studio-example-for-a-visual-reference). Match the action, target, evidence, and input. Choose by how the task works, not by industry or a familiar app name. If an example matches only one design decision, use it for that decision rather than for the whole screen.
2. Open the example at a relevant size. Perform the action through its UI. Note the starting state, result, and what the action leaves unchanged. Capture the screen that shows why the arrangement works.
3. Read the implementation. Follow the input through the state change to the visible result. Locate the markup or render function that emits the selected work area, and read the styles that are active in that state and at that width.
4. Record the action and its source in the [HTML review](../interface-design-workflow-review-preview/references/review-entry.md). List the parts of the example that support the task. Keep the record outside the app.

If the example will not run or its source is unavailable, choose another runnable example. Keep the image as a secondary reference. If no suitable example is available, report what is missing and stop at research.

To build from a worked example, use the [main design workflow](../human-interface-design/SKILL.md#design-and-build-an-interface).

## Research a named product

Use public documentation, demonstrations, and read-only views. Match the task, content, and state. Look at how users find an action, see its result, and recover. Distinguish what you observed, what the documentation says, and what you could not verify. Do not place holds, make bookings, submit transactions, or otherwise change live state.

For close visual parity with a named product, compare equivalent screens before adding effects. [Rex's designer](https://x.com/almonk/status/2128782424326738428) compared the native app with its HTML copy.

## Hand off the study

For a research-only request, share the capture and findings and stop. If you delegate implementation, send the capture, entry point, action, source location, and parts to keep or change. Tell the implementer to repeat the action and read the relevant code before building. When working alone, use those same details to start the preview.
