---
name: interface-design-workflow-design
description: "Design or change an interface in four passes. Carry the same task through layout, behavior, and appearance. Get approval of a working HTML preview before changing production UI for a new visual direction."
hide: true
---

# Design and verify a task

For a small change that keeps the interface's appearance, use the existing interface as the reference. Perform the affected task and read its implementation before editing.

## Track the design in OMP todo

For new UI or a new look and feel, the parent tracks the checkpoints below in OMP's `todo` tool. Add missing items to the existing list before drafting or delegating. If `todo` is unavailable, follow the same sequence without a list. Contributors report evidence to the parent.

| Todo item | Mark done only when |
| --- | --- |
| Prepare the project `DESIGN.md` | The project has its own specification, and you have read the parts that apply. |
| Operate the primary example and read its source | The review record names the action you took, what changed, what stayed fixed, and the code that explains it. |
| Define the work | The brief names the user, the result they need, and a likely mistake. |
| Structure the workspace | At the smallest size, the same task state appears in two layouts. A capture shows why you rejected one. |
| Specify behavior and access | Each supported input has a path to the result and a way to recover. |
| Refine the visual cues | You have compared the layouts and resolved [appearance blockers](../interface-design-workflow-review-appearance/SKILL.md). |
| Create the HTML review | A separate entry opens the working preview, the reference, and the layout comparison. |
| Verify the HTML review | You have performed the task and recovery at the relevant sizes. Switching review views preserves work. |

When production changes are in scope, add an explicit approval checkpoint before editing production UI. A request for a preview in the first reply keeps the other checkpoints. You can split the preview across files.

## Prepare a new visual direction

Read [`skill:interface-design-workflow-visual-specification`](../interface-design-workflow-visual-specification/SKILL.md) to prepare the project `DESIGN.md`. If the user requests only the specification, stop after that workflow.

Run [`skill:interface-design-workflow-study-reference`](../interface-design-workflow-study-reference/SKILL.md) to operate the primary example, read its source, and record what the design should match. Finish both steps before sketching, writing interface code, or assigning implementation.

Before writing interface code, update `DESIGN.md` with the reference's surface, text, selection, and action colors where they fit. Carry over the spacing within and between work groups. For each change, name the task or platform constraint that requires it. Keep a starter palette provisional until you have seen it beside the reference.

## Work through four design passes

Before sketching, read the applicable [platform and host guides](../human-interface-design/designbook/guide-index.md#platform-and-host-guides). Open the [principle](../human-interface-design/foundations/principles.md#choose-a-principle-for-the-decision) or [guide](../human-interface-design/designbook/guide-index.md#guides-by-design-decision) for the decision at hand. Reapply it when a later pass revisits that decision.

Keep the same user, task, work object, constraints, expected result, and likely failure or interruption across all four passes. Record each decision and how to check it. If a check fails, revise the first decision that caused it and repeat the affected checks. See [Monitor Mix across four passes](../human-interface-design/foundations/principles.md#carry-one-principle-through-all-four-passes).

### 1. Define the work

Identify the user, their experience, how often they do the task, and the cost of a mistake. Record the input method, host, and smallest supported view. Describe the intended result in the user's words. If an interface exists, perform the task and read the implementation.

Before writing HTML or CSS, record what the user must notice first and what the action must leave unchanged. Name a visible reason to reject the screen and the state in the reference that sets the standard. Keep these notes out of the interface.

### 2. Structure the workspace

Place the work object, evidence, actions, and results using [Organize around the work](../interface-design-principle-organize-around-the-work/SKILL.md). For a full app, map how users move between workspaces and resume work. Use [Prioritize the cues for the next decision](../interface-design-principle-prioritize-decision-cues/SKILL.md) to decide which text, badges, and frames belong there.

For a new visual direction, render two ways to arrange the work at the smallest size. Base one layout on the worked example. If the project already has a layout, use it as the other option. Use the same data and task state. Changing only the palette does not count. Share task logic if both layouts run. Only the chosen layout needs full behavior.

Choose the layout that keeps the target and the evidence for the next decision together. Keep a capture of the rejected layout and say what it made harder. Give space freed by removing a container or heading to the work itself.

### 3. Specify behavior and access

Define [interaction states](../human-interface-design/interaction/states.md) and [input feedback](../human-interface-design/interaction/input-feedback.md). For each action, name the affected object, state change, visible result, and recovery path. Use the principle index for unresolved decisions about commit, interruption, input, or spatial work.

Perform the task and recover with the supported inputs. Check accessible names, focus, and alternatives to dragging. Use the [warning attribution check](../human-interface-design/evaluation/checks.md#reject-a-pattern-for-an-observed-failure) when an error or limit names a cause.

### 4. Refine the visual and motion cues

Use [visual priority](../interface-design-principle-prioritize-decision-cues/SKILL.md), [material](../interface-design-principle-make-material-explain-structure/SKILL.md), and [motion](../interface-design-principle-tie-motion-to-state/SKILL.md) where each makes the work clearer. Use color, type, material, and shape together. Reserve room for [the longest formatted value](../human-interface-design/evaluation/checks.md#check-formatted-values) in a control.

Open the chosen and rejected layouts in the state that decided the choice. Use [`skill:interface-design-workflow-review-appearance`](../interface-design-workflow-review-appearance/SKILL.md) to fix appearance blockers and check the same state again.

## Review the proposed design

Use [`skill:interface-design-workflow-review-preview`](../interface-design-workflow-review-preview/SKILL.md) to verify and share the HTML review. For a preview-only request, stop after sharing it. For a new interface or a new look and feel, continue to production only after the user approves a direction.

## Implement and verify the approved design

If implementation is in scope, reuse preview code that meets the requirements. Implement the complete task, including error and recovery paths. Approval covers the design, not production behavior. Use [`skill:interface-design-workflow-evaluate`](../interface-design-workflow-evaluate/SKILL.md) at the entry point users open.

Report the task, key states, reason for the layout, and checks you ran. Link to the working example if there is one. Say whether the approved design has replaced the version users open.
