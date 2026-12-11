---
name: interface-design-workflow-evaluate
description: "Review a UI, verify a redesign, or accept a worked example. Check task outcomes, recovery, access, appearance, and behavior in the intended host."
hide: true
---

# Evaluate an interface

## Set the scope

A review does not authorize production edits. Name the user, task, expected result, and a likely mistake. Read [`skill:human-interface-design`](../human-interface-design/SKILL.md) and the [platform and host guides](../human-interface-design/designbook/guide-index.md#platform-and-host-guides) for the target. For a redesign, compare the same content, state, size, and input in both versions.

For a focused fix, exercise the affected path and its neighbors. For a new workflow, use the cases chosen during design. Before acting, predict the result from the underlying records. Change one relevant fact and repeat. A badge and a button driven by the same flag cannot confirm each other. For example, after moving a booking, reopen the source and destination schedules. Check the next booking as well as the one that moved.

## Perform the checks

| Check | What to do | What to record |
| --- | --- | --- |
| Task and recovery | Complete the task. Make a likely mistake and recover. If interruption matters, return to an unfinished edit and enter the next input without restoring focus yourself. | The target, result, and a related object or destination that must stay unchanged. |
| Input and access | Use the supported keyboard, pointer, and touch paths. Check names, roles, values, focus, contrast, text scaling, and alternatives to dragging. | The input and state that pass or fail. |
| Motion | Watch the rendered transition. Check alignment and timing mid-movement, then interrupt or reverse it where possible. Try reduced motion where relevant. | What stayed aligned or drifted, how the next input affected motion, and the final state. Start and end images alone cannot establish continuity. |
| Intended host | Perform the task in the intended host with representative data. Reopen, resize, reconnect, or apply an external update if the task calls for it. If readers use `file://`, open that entry point. | The host version, size, input, result, and conditions you could not verify. |
| Appearance | For an existing interaction, compare the affected states with the approved screen. For a new direction, use [`skill:interface-design-workflow-review-appearance`](../interface-design-workflow-review-appearance/SKILL.md). | Matched captures and an appearance verdict separate from task and contrast results. |

Use the [failure cases](../human-interface-design/evaluation/checks.md) to diagnose an observed problem. For a session with participants, use the [task review guide](../human-interface-design/evaluation/task-review.md). To review a schema or tokens, use [`skill:interface-design-workflow-visual-specification`](../interface-design-workflow-visual-specification/SKILL.md).

## Report the results

For each issue, record how to reproduce it, what happened, its effect on the user, a fix, and how to verify that fix. Report incorrect commits, lost work, and inaccessible actions before appearance issues. Separate visual checks, task results, and unverified conditions. Sample data cannot prove readability with live data. A browser preview cannot verify native behavior or tell you how a first-time user interprets an icon.
