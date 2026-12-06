---
name: interface-design-workflow-review-appearance
description: "Judge the appearance of a rendered interface against a task-matched reference. Check visual priority, app identity, layout, typography, and restraint. Report blockers separately from preferences and task results."
hide: true
---

# Review a rendered interface

## Compare the screens

Open the actual screens before reading the author's rationale. Use the normal and smallest sizes. Put the reference and the chosen layout side by side. If a layout was revised or rejected, compare the versions with the same data, size, and state. Include long labels or a busy state when they affect the work. Read the project `DESIGN.md` for the agreed direction and exceptions.

Use the primary worked example as the minimum standard. Name a relationship the reference makes clear. Check whether the new design is at least as clear for its own task and as precise in type, spacing, and state changes. Beating the rejected layout is not enough. Do not copy the reference's theme or unrelated features.

If no comparable reference is available, report visible defects and leave the reference comparison unverified.

| Look for | Send the design back if |
| --- | --- |
| First glance | A heading, badge, chart, or panel competes with the evidence needed for the next decision. Check both initial and active states. |
| App identity | The working screen starts with a [branding header](../interface-design-principle-prioritize-decision-cues/SKILL.md) instead of the task or workspace. Small icons and labels still count. |
| Task-specific character | Hiding the title makes it hard to tell what the tool does. Make the timeline, waveform, ledger, spatial view, or other work object identifiable. |
| Fit and finish | Alignment, color, type, material, or motion makes the content or a state harder to read. Inspect realistic values and long labels. |
| Restraint | Copy or framing repeats an existing cue. Try removing it. Preserve information needed for consent, recovery, or a choice users cannot otherwise make. |

## Record the decision

For a new app or substantial redesign, ask an available read-only reviewer to inspect the captures. Send the task, state, reference, and specification. Keep the author's verdict out of the brief. If you work alone, make a separate review pass and report that it was not independent. The designer owns revisions.

For each finding, name the screen and state, quote or point to the visible evidence, and say what would pass at the same size. Mark violations of the brief and defects that impede the task as blockers. Label viable alternatives within the brief as preferences. Measure contrast, target size, or control distance where useful. Do not assign a beauty score or apply a landing-page element budget to a workbench.

When edits are in scope, fix the most consequential blocker first. Capture the same state again and mark findings resolved, unresolved, or new. Missing captures, a passing task, valid tokens, and completed todo items cannot clear an appearance blocker. For review-only work, report the findings without editing the UI.

Adapted from [oh-my-design's slop audit](https://github.com/kwakseongjae/oh-my-design/blob/HEAD/skills/omd-slop-audit/SKILL.md) and [designer reviewer](https://github.com/kwakseongjae/oh-my-design/blob/HEAD/.claude/agents/omd-designer-review.md).
