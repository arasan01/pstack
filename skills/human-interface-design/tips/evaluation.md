# Evaluate a UI change

Run a short task walkthrough before judging polish. Use the checks that match the change and record the environment, outcome and any missing evidence.

| Pass | Test | Useful evidence |
| --- | --- | --- |
| Task and state | Complete the main task, make a likely mistake, and recover. Interrupt before committing and resume later. | Task completed, wrong-target actions, recovery steps, and the observed or missing status. |
| Inputs and accessibility | Walk primary paths with supported keyboard, pointer and touch as applicable. Inspect names, roles, values, focus, contrast, text scale, and alternatives to dragging. | Device/input and size, exact focus or state failure, and tool or manual checks. |
| Visual and layout | Inspect smallest useful and normal sizes, light/dark, long content and scale variants. | Before/after images at realistic sizes and what changed in scanning or comprehension. |
| Host and real time | Try external changes, reopen, resize, automation or reconnect, and sustained workload where relevant. | Host, format and version, representative input, captured state or timings and any limits. |

If comparing variants, use the same task and fixture. Count errors and recovery as well as task time. Treat small samples as diagnostic, not proof of a universal rule. Screenshots establish presentation, not interactive correctness. Static review and a checklist do not constitute a task walkthrough or accessibility certification.

For each finding record **scope and repro → observed evidence → user impact → suggested change → how to verify it**. Prioritize incorrect commits, unusable access paths, and lost work above visual polish. Label unobserved behavior as unverified rather than failing it by assumption.

![Music selected in a three-channel mixer, with focus on Muted and Music named in the inspector](../assets/studies/mixer.webp)

Ask someone to name the editing target, then the focused control, then the meter source. Log the answers separately. If the first two are both reported as “Music,” check whether the focus outline survives the selected-row fill.
