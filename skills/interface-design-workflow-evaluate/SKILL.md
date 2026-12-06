---
name: interface-design-workflow-evaluate
description: "Review a UI, verify a redesign, or accept a worked example. Check task outcomes, recovery, access, appearance, and behavior in the intended host."
hide: true
---

# Evaluate an interface

## Set the scope

A review does not authorize production edits. Name the user, task, expected result, and a likely mistake. Read the applicable [principles](../human-interface-design/foundations/principles.md#choose-a-principle-for-the-decision) and [platform and host guides](../human-interface-design/designbook/guide-index.md#platform-and-host-guides). For a redesign, compare the same content, state, size, and input in both versions.

## Perform the checks

| Check | What to do | What to record |
| --- | --- | --- |
| Task and recovery | Complete the task. Make a likely mistake and recover. If interruption matters, return to an unfinished edit and enter the next input without restoring focus yourself. | The target, result, and a related object or destination that must stay unchanged. |
| Input and access | Use the supported keyboard, pointer, and touch paths. Check names, roles, values, focus, contrast, text scaling, and alternatives to dragging. | The input and state that pass or fail. |
| Motion | Watch the transition during the task. Try an interruption and reduced motion where relevant. | The action, observed transition, and resulting state. |
| Intended host | Perform the task in the intended host with representative data. Reopen, resize, reconnect, or apply an external update if the task calls for it. If readers use `file://`, open that entry point. | The host version, size, input, result, and conditions you could not verify. |
| Appearance | Use [`skill:interface-design-workflow-review-appearance`](../interface-design-workflow-review-appearance/SKILL.md) to judge the screen against the reference. | Matched captures and an appearance verdict separate from task and contrast results. |

Use the [failure cases](../human-interface-design/evaluation/checks.md) to diagnose an observed problem. For a session with participants, use the [task review guide](../human-interface-design/evaluation/task-review.md). To review a schema or tokens, use [`skill:interface-design-workflow-visual-specification`](../interface-design-workflow-visual-specification/SKILL.md).

## Report the results

For each issue, record how to reproduce it, what happened, its effect on the user, a fix, and how to verify that fix. Report incorrect commits, lost work, and inaccessible actions before appearance issues. Separate visual checks, task results, and unverified conditions. Sample data cannot prove readability with live data. A browser preview cannot verify native behavior or tell you how a first-time user interprets an icon.
