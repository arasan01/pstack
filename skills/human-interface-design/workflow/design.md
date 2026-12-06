# Design and verify a task

Use this workflow for a new design or a change to an existing interface. For a small change, keep decisions that still hold and verify the assumptions the change depends on.

## Work through four design passes

Before sketching, read the [design principles](../foundations/principles.md) and the relevant [platform and host guides](../designbook/guide-index.md#platform-and-host-guides). If the project has a `DESIGN.md`, [read its guidance for the target screen](../designbook/design-md.md#format-and-scope). Use the same representative task and likely mistake or interruption in all four passes. Keep the objects, constraints, and expected result the same.

At each pass, reread the relevant principle. Record the decision, tradeoff, and expected result. Check what the current sketch or prototype can show, and note what it cannot prove. If a later check fails, return to the first pass whose decision caused the failure. Revise that decision and repeat the affected checks. See [one principle through all four passes](../foundations/principles.md#carry-one-principle-through-all-four-passes).

### 1. Define the work

Identify the operator, their experience, how often they do the task, and what an error costs. Record the input method, host, and smallest supported view. Describe the intended result in the user's words. For an existing interface, perform the task and inspect its implementation. Before borrowing another product's appearance, [study a comparable workflow](examples.md#compare-with-a-reference).

**Check.** Name what must change, what must stay the same, and how the operator can tell.

### 2. Structure the workspace

Apply recognition, proximity, and disclosure to the operator's decisions. Use [composition](../visual-design/composition.md) and [density](../visual-design/density-direction.md#choose-density-for-familiarity-and-frequency) to place the work object, evidence, action, and result. Start without decorative styling. Compare arrangements when the choice is uncertain.

**Check.** Walk through the task at the intended and minimum sizes. Can the operator compare relevant items and see what the next action will affect without losing the target?

### 3. Specify behavior and access

Apply control and recovery using [interaction states](../interaction/states.md) and [input and feedback](../interaction/input-feedback.md). Name the owner of each state. Record what changes during input, what commits, what canceling or using Undo restores, and where focus moves. In a spatial task, let the operator change the view and act on the object. Changing the view must leave the object and its edit history unchanged.

**Check.** Replay the task and recovery with supported inputs. Check accessible names, focus, and alternatives to dragging.

### 4. Refine the visual and motion cues

Reapply the principles to what needs attention first. Use the relevant guides on [color](../visual-design/color.md), [typography and icons](../visual-design/typography-icons.md), [material](../visual-design/material-light.md), and [motion](../visual-design/motion.md). Compare candidates with the same content, size, and state.

**Check.** Inspect idle, active, and recovery captures at actual size. Look for competing accents, misalignment, unreadable or clipped text, and motion that hides the result. Check minimum contrast separately from visual priority.

## Agree on the design direction

For a new design or a redesign that changes how the interface looks or feels, share a working HTML preview and get explicit approval before editing production UI. A design request and silence do not approve a preview.

1. Reuse the project's HTML design review shell or make a separate local HTML index. Add a named entry the user can open. Keep the preview out of production routes and assets. For a native target, HTML can show the proposed direction but cannot verify native behavior.
2. Let the user perform the interaction that matters to the decision at the intended size. Include the current design or a second candidate when the choice matters. Compare the same data, viewport, and task state. For a visual-only browser change, reuse the working interface when you can isolate the change. Switch candidates without clearing open windows, the selection, or drafts.
3. Open the preview in a browser before sharing it. Point out differences the user can see or try, such as how a control responds to a press, where a layer overlaps a window, or where focus returns. State what is simulated and what must stay unchanged.
4. Share the entry point and ask which direction to use. Record the approved appearance, main interaction, target platforms, and constraints. If the user requests changes, revise the preview and share it again. Ask before changing the approved direction or using it on an unapproved platform.

## Implement and verify the approved design

When implementation is in scope, use the reviewed code if it meets the agreed requirements. Approval of the preview does not verify the implementation. Use the entry point readers will use and follow the [evaluation checks](../evaluation/checks.md). For a redesign, compare the original and revision at the same size with the same data and task state. Inspect the rendered result yourself and apply the [checks for generic or misleading visual treatments](../evaluation/checks.md#reject-ai-slop-in-working-screens).

Report the task, important states, why you chose the layout, and what you verified. Link to the working example when there is one. Say whether it has replaced the version readers use.
