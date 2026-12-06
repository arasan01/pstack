---
name: interface-design-workflow-design
description: "Design or change an interface in four passes. Carry the same task through layout, behavior, and appearance. Get approval of a working HTML preview before changing production UI for a new visual direction."
hide: true
---

# Design and verify a task

For a small change, keep established decisions and verify the assumptions the change depends on.

## Track the design in OMP todo

For new UI or a new look and feel, the parent uses OMP's `todo` tool before drafting or delegating. Read this workflow first. If a todo list already exists, append the missing items to that list before doing more design work. Do not start a second list.

| Todo item | Mark done only when |
| --- | --- |
| Place or read the project `DESIGN.md` | The specification is at the project root or the existing project specification has been read. Reading a bundled preset does not complete this item. |
| Open the primary reference and record the layout decision | You have opened the image and recorded the relationship you will carry over. |
| Define the work | You can name the task, its expected result, and a likely mistake. |
| Structure the workspace | The work and the evidence needed for the next decision stay together at the smallest size. |
| Specify behavior and access | You have mapped the target, result, and recovery for the supported inputs. |
| Refine the visual cues | You have checked what draws attention first and removed any text or treatment that competes without helping the task. |
| Create the review entry | A separate entry opens the working UI and reference image. |
| Verify the review in a browser | You have performed the key action and recovery at the relevant sizes. Switching to the reference keeps the work in place. |

Finish the specification and reference items before writing interface code. If the user asks only for a `DESIGN.md`, stop at the first item. For a preview-only request, stop after verifying the review. Add an approval item before any production edits when those edits are in scope. A request for the first reply does not remove the review items or require putting everything in one HTML file.

When native task tracking is unavailable, follow the same sequence in the turn. Contributors report evidence to the parent rather than starting their own project-wide lists.

## Prepare a new visual direction

Skip this section for a behavior-only fix that keeps the look and feel. For new UI or a new look and feel, check the target project root for [its `DESIGN.md`](../interface-design-workflow-visual-specification/SKILL.md#initialize-the-project-specification) before any HTML or CSS work. If none applies, place a baseline or write the specification there first. A preset read from the skill directory is not the project specification. If the user asks only for setup, stop after placing it.

### Look at worked examples before sketching

1. Open the [catalog by task](../human-interface-design/designbook/catalog.md#choose-a-studio-example-for-a-visual-reference). Match the key action, its target, the likely mistake, and the input method. A similar industry or look is not enough.
2. Open the primary example in the relevant state or open a capture. Use the [catalog by design question](../human-interface-design/designbook/catalog.md#choose-a-studio-example-by-design-question) for secondary details such as focus. Label those references as secondary. If you cannot find, open, and share a suitable primary image, report the blocker and stop at nonvisual research. Do not sketch or write HTML or CSS. A description or `DESIGN.md` cannot replace the image.
3. Put the image you opened on the first line of the proposal. Use its resolved path or a direct link if the client cannot embed images. Below it, explain which relationship between screen regions you will carry over. Name the main work area, its supporting information, and what you will leave behind. Explain what changes with size or input.
4. Give every contributor the image and the layout decision before they sketch. Follow the user's limits on sharing the image. Keep both together in the [HTML review](#agree-on-the-design-direction).

### Research a comparable product

When using another product as the reference, inspect public documentation, demonstrations, or read-only views. Match the task, content, and state. Look at how users find the action, see its result, and recover. Distinguish what you saw, what the documentation says, and what you could not verify. Skip any action that might change live state. Do not place holds, make bookings, or submit transactions.

If the brief calls for close visual parity, compare equivalent screens before adding effects. [Rex's designer](https://x.com/almonk/status/2128782424326738428) compared the native app with its HTML copy. For an original design, compare where the same action appears, what draws attention to it, and when feedback appears.

## Work through four design passes

Read the relevant [platform and host guides](../human-interface-design/designbook/guide-index.md#platform-and-host-guides). Use the [principle index](../human-interface-design/foundations/principles.md#choose-a-principle-for-the-decision) for each open decision. Read a principle in full and use it again when it applies later.

Keep the same user, task, work object, constraints, expected result, and likely mistake or interruption through all four passes. Record each decision, what must stay true, and how to check it. Use the checks the sketch or prototype supports. If one fails, revise the earliest decision that caused it and repeat the affected checks. See [Monitor Mix across four passes](../human-interface-design/foundations/principles.md#carry-one-principle-through-all-four-passes).

### 1. Define the work

Identify the user, their experience, how often they do the task, and the cost of a mistake. Record the input method, host, and smallest supported view. Describe the expected result in the user's words. If there is already an interface, perform the task and inspect its implementation.

**Check.** Name what must change, what must stay the same, and how the operator can tell.

### 2. Structure the workspace

Use [the workspace principle](../interface-design-principle-organize-around-the-work/SKILL.md) to place the object, evidence, actions, and results. For a full app, map how users move between workspaces and resume work. Apply [the cue priority principle](../interface-design-principle-prioritize-decision-cues/SKILL.md) to decide which text, badges, and framing belong in the UI.

**Check.** At normal and minimum sizes, find the first work object you can act on and the cue you need to decide. Keep related evidence together. Move secondary totals, explanations, and history if they hide the task. Try a different arrangement if a generic dashboard or a stack of desktop panes makes the work harder to follow.

### 3. Specify behavior and access

Specify the [interaction states](../human-interface-design/interaction/states.md) and [input feedback](../human-interface-design/interaction/input-feedback.md). Trace each action to its target, state change, and visible result. Use the principle index where commit, recovery, input, or spatial work needs a decision.

**Check.** Perform the task and recover using the supported inputs. Check accessible names, focus, and alternatives to dragging. When a warning names a cause, change a different object and see whether the warning still points to the right cause. Show shared limits at the shared level when no one object caused the problem.

### 4. Refine the visual and motion cues

Choose [visual priority](../interface-design-principle-prioritize-decision-cues/SKILL.md), [material](../interface-design-principle-make-material-explain-structure/SKILL.md), and [motion](../interface-design-principle-tie-motion-to-state/SKILL.md) for the decisions they clarify. Use color, type, material, and shape together. Compare designs with the same content, size, and state.

**Check.** Inspect idle, active, and recovery views at actual size, alongside the reference. Cover the title and introduction. Check whether the task and main action are recognizable. Remove extra text, accents, or framing before adding another treatment. Check alignment, clipping, motion, and contrast. Reserve room for [the longest formatted value](../human-interface-design/evaluation/checks.md#check-formatted-values) when a control displays one.

## Agree on the design direction

For a new design or a change in look and feel, share a working HTML preview. Get explicit approval before editing production UI. A design request or silence does not count as approval.

### Prepare the review entry

Use the project's HTML review shell or generate a separate `review.html`. Show the working preview and the reference image you opened. Keep the review and its assets out of production routes and content. For a standalone preview, place the image beside the preview. Run `node <skill-directory>/scripts/create-review.mjs <project-directory> <preview.html> <local-image> "<app, state, and relationship>"`. Resolve the script from this skill. It checks for the project specification and creates a review without a server, bundler, or runtime dependency. HTML can show a design for a native target. It cannot verify native behavior.

Let the user perform the key interaction at the intended size. Include the current design or another option when the choice matters. Match the data, viewport, and task state. For a visual-only browser change, reuse the working interface if you can isolate the change. Switching designs must preserve open windows, selection, and drafts.

### Verify the preview

1. Open the review entry in a fresh browser state at the normal and smallest sizes. Confirm that the reference renders and switching to it does not reset the preview.
2. Perform the key action and a likely mistake through the normal input path. After each, check the target, result, and next action. If they are out of view, reach them without losing the target. Check a related object that must stay unchanged, then recover.
3. At the smallest size, [remove redundant UI elements](../human-interface-design/evaluation/checks.md#reject-ai-slop-in-working-screens) from the initial view and repeat the task. Keep instructions where consent, errors, or recovery need them. Check [formatted values after blur](../human-interface-design/evaluation/checks.md#check-formatted-values).
4. If the specification or standalone review entry is missing, the reference fails to render, a dialog blocks the initial view, a value clips, a control is covered, or an error names the wrong object, fix the preview and repeat the checks. Do not report a bare app link or an in-app reference panel as the review entry.

### Confirm approval

Share the verified review entry and the path to the project specification. Report the size, action, result, and what was simulated. For a preview-only request, stop here. For production changes, ask which direction to use. Record the approved appearance, key interaction, target platforms, and constraints. Share a revised preview if the user asks for changes. Ask before changing the approved direction or applying it to another platform.

If `DESIGN.md` is a draft or the preview changes its visual decisions, align the specification with the approved preview before editing production UI.

## Implement and verify the approved design

If implementation is in scope, reuse the preview code if it meets the agreed requirements. Implement the complete task, including errors and recovery. Approval does not verify production behavior. Run [`skill:interface-design-workflow-evaluate`](../interface-design-workflow-evaluate/SKILL.md) at the entry point users will open.

Report the task, key states, reason for the layout, and checks you ran. Link to the working example if there is one. Say whether it has replaced the version users open.
