---
name: interface-design-workflow-review-appearance
description: "Judge the appearance of a rendered interface against a task-matched reference. Check visual priority, app identity, layout, typography, and restraint. Report blockers separately from preferences and task results."
hide: true
---

# Review a rendered interface

## Compare the screens

Open the actual screens before reading the author's rationale. Use the normal and smallest sizes. Put the reference and the chosen layout side by side. If a layout was revised or rejected, compare the versions with the same data, size, and state. Include long labels or a busy state when they affect the work. Read the project `DESIGN.md` for the agreed direction and exceptions.

Use the approved screen for an existing design. For a new direction, compare the regions the worked example actually informed. Check the agreed layout, type, spacing, and state cues. If the reference itself obscures a warning or loses focus, report the defect rather than requiring the new screen to reproduce it. A difference alone is not a defect.

At working size, note what draws your eye first. Judge the full screen, including colored content. Check text contrast separately. If an accent competes with a warning, name the competing elements and the consequence. Only when edits are authorized, try a quieter treatment and repeat the task with the same data.

If no comparable reference is available, report visible defects and leave the reference comparison unverified.

| Look for | Send the design back if |
| --- | --- |
| First glance | The first thing you notice is not the evidence or action needed in that state. Check the initial screen and a state where action is needed. |
| App identity | The working screen starts with an [app name or mark](../human-interface-design/SKILL.md#prioritize-the-cues-for-the-next-decision) instead of the task or workspace. Small icons and text-only headers count. |
| Task-specific character | Hiding the title makes it hard to tell what the tool does. Make the timeline, waveform, ledger, spatial view, or other work object identifiable. |
| Fit and finish | Alignment, color, type, material, or motion makes the content or a state harder to read. Inspect realistic values and long labels. |
| Restraint | Copy or framing repeats an existing cue. Try removing it. Preserve information needed for consent, recovery, or a choice users cannot otherwise make. |

## Record the decision

When a separate review is required and permitted, give the reviewer the task, state, reference, and specification without the author's verdict. Keep captures local. Report any missing independent review. An author's inspection cannot substitute for it or for user approval.

For each finding, name the screen and state, quote or point to the visible evidence, and say what would pass at the same size. Mark violations of the brief and defects that impede the task as blockers. Label viable alternatives within the brief as preferences. Measure contrast, target size, or control distance where useful. Do not assign a beauty score or apply a landing-page element budget to a workbench.

When edits are in scope, fix the most consequential blocker first. Capture the same state again and mark findings resolved, unresolved, or new. Missing captures, a passing task, valid tokens, and completed todo items cannot clear an appearance blocker. For review-only work, report the findings without editing the UI.

Adapted from [oh-my-design's slop audit](https://github.com/kwakseongjae/oh-my-design/blob/HEAD/skills/omd-slop-audit/SKILL.md) and [designer reviewer](https://github.com/kwakseongjae/oh-my-design/blob/HEAD/.claude/agents/omd-designer-review.md).
