---
name: interface-design-workflow-study-reference
description: "Study a design reference before sketching or implementation. Operate a comparable worked example, read its source, and use the parts of its design that fit the new task. Research live products without changing them."
hide: true
---

# Study a design reference

Finish the study before sketching or starting implementation. A reference study does not authorize a redesign.

## Operate a worked example

1. Pick a runnable example from the [catalog by task](../human-interface-design/designbook/catalog.md#choose-a-studio-example-for-a-visual-reference). Match the action, target, evidence, and input. Comparing two receipts is a different task from comparing two exposures of one photograph.
2. Open the example at a relevant size. Perform the action through its UI. Note the starting state, result, and what the action leaves unchanged. Capture the screen that shows why the arrangement works.
3. Read the implementation. Follow the input through the state change to the visible result. Find the layout or rendering rule that makes the result clear.
4. Use the worked example as the starting design. Keep its layout, type, spacing, colors, controls, and interaction where they fit the new task and platform. Change what the new content, input, viewport, or project `DESIGN.md` requires. Leave unrelated features out.
5. Record the action and its source in `referenceStudy` in the [HTML review record](../interface-design-workflow-review-preview/references/review-entry.md). In `reference`, name what you will keep and what must change. Keep the record outside the app.

If the example will not run or its source is unavailable, choose another runnable example. Keep the image as a secondary reference. If no suitable example is available, report what is missing and stop at research.

In [Light Table](../human-interface-design/designbook/examples/index.html#app=image-light), move the **Before/After divider** from 50% to 52%. Both renderings stay in place. In [the source](../human-interface-design/designbook/examples/image-light/studio.js), `setDivider` calls `updateClip` to move the clip boundary. For another comparison of the same subject, start with the aligned images and divider. Leave out the photography toolbar if the new task does not need it.

## Research a named product

Use public documentation, demonstrations, and read-only views. Match the task, content, and state. Look at how users find an action, see its result, and recover. Distinguish what you observed, what the documentation says, and what you could not verify. Do not place holds, make bookings, submit transactions, or otherwise change live state.

For close visual parity with a named product, compare equivalent screens before adding effects. [Rex's designer](https://x.com/almonk/status/2128782424326738428) compared the native app with its HTML copy.

## Hand off the study

Put the capture first in the proposal. Give implementers the entry point, action, code location, and the parts of the reference to keep or change. Each implementer repeats the action and reads the relevant code. The owner checks their evidence before clearing them to build. For a research-only request, share the findings and stop.
