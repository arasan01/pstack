---
name: interface-design-workflow-evaluate
description: "Review a UI, verify a redesign, or accept a worked example. Check task outcomes, recovery, access, appearance, and behavior in the intended host."
hide: true
---

# Evaluate an interface

## Set the scope

A review does not authorize production edits. Before reviewing appearance, name the user, task, expected result, and one likely mistake. Choose the relevant [principles](../human-interface-design/foundations/principles.md#choose-a-principle-for-the-decision) and check the [platform and host](../human-interface-design/designbook/guide-index.md#platform-and-host-guides). For a redesign, compare the old and new interfaces with the same size, content, input, and task state.

## Perform the checks

| Check | What to do | What to record |
| --- | --- | --- |
| Task and recovery | Complete the task. Make a likely mistake and recover. If interruption matters, resume an edit and enter the next input without restoring focus yourself. | The target, outcome, and a related object or destination that must stay unchanged. |
| Input and access | Use the supported keyboard, pointer, and touch paths. Check names, roles, values, focus, contrast, text scaling, and alternatives to dragging. | The input and state that pass or fail. Seeing a control does not show that someone can operate it. |
| Appearance and motion | Inspect idle, active, and recovery states at normal and minimum sizes. Use realistic long text, relevant themes, and states that can occur together. Observe motion during the task and check reduced motion where relevant. | Matched captures for appearance. Direct observation or a recording for behavior. Judge visual hierarchy and character separately from task success. |
| Host and real time | Perform the task in the intended host with representative data. Reopen, resize, reconnect, or apply an external update when the task calls for it. If readers use `file://`, open `file://`. | The host version, size, input, result, fixture limits, and conditions you could not verify. |

If references guided the design, open the actual images alongside the delivered screen. Compare matching states at comparable sizes. Check what transferred and what the design deliberately changed. A working task or passing contrast check does not establish visual quality.

Use the [failure cases](../human-interface-design/evaluation/checks.md) to diagnose an observed problem. For a review with participants, use the [task review guide](../human-interface-design/evaluation/task-review.md). For a schema or token review, use [`skill:interface-design-workflow-visual-specification`](../interface-design-workflow-visual-specification/SKILL.md).

## Report the results

For each issue, give the steps to reproduce it, what happened, the effect on the user, a proposed fix, and how to retest. Put incorrect commits, lost work, and inaccessible actions before appearance issues. Report visual checks, interaction checks, and unverified conditions separately. Fixed fixtures cannot prove live readability. A browser preview cannot prove native behavior or tell you how a first-time user interprets an icon.
