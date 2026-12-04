---
name: arena
description: "Spawn N parallel candidates at the same task, pick a base, graft the strongest parts of the losers into it. Use for /arena, 'arena this', 'throw it in the arena', or when one attempt at a non-trivial artifact would lock in the wrong shape."
---

# Arena

Use the shared guidance in `skill:poteto-mode` within the accepted brief. Reading it does not start another workflow or select an agent or model.

Follow the phases within the accepted brief and native policy. Use the existing plan for work you coordinate. If you have an assigned subtask, reuse the parent's plan and grounding without duplicating whole-task todos. If you are a candidate, stop at the requested artifact. Do not start a new arena. The invocation type does not grant additional authority or permissions.

## Phase A: Frame

Give every candidate the same task prompt.

1. State what artifact each candidate must produce.
2. Write a rubric with 3 to 6 concrete criteria you can score in Phase D. Give candidates only the task, not the rubric.
3. Select runners through native agent settings and `modelRoles`. Use a supported override only for an explicit model comparison or named-model request. Preserve independent perspectives even when runners share a model.
4. Give each candidate its own output location (a git worktree where possible, otherwise `/tmp/arena-<slug>/candidate-<n>/`), per the **separate-before-serializing-shared-state** principle skill.

If a runner cannot run, identify why. Replace an unavailable runner only with one that native policy allows. Do not bypass a denial or silently switch models. Aim for at least two artifacts unless the user asked for one. Report any shortfall. If no runner could run, report the blocker.

## Phase B: Fan out

Spawn all N subagents in one `task` call with N independent entries in `tasks[]`. Give each subagent the task, the path to the shared grounding, and its own output path. Ask it to produce the artifact and a short rationale that names the alternatives it considered and what it rejected.

If a candidate produces no output, proceed with N-1 and note the dropout.

## Phase C: Cross-judge

Wait for all candidates to finish. Use native settings to identify the parent's model family and select a judge from another family that policy allows. If either family is unknown or no eligible judge can run, skip Phase C and say why. Otherwise, dispatch the judge as a read-only `reviewer`.

Give the judge the rubric and identify each candidate by its path. Ask the judge to score each criterion and explain which candidate it recommends as the base. Read the candidates in Phase D while the judge works. Do not dispatch the judge while candidates are still writing.

Skipping this cross-judge does not waive an independent correctness review required by another playbook.

## Phase D: Pick a base

Read every candidate's artifact in full before you choose. Score each criterion separately. If the cross-judge ran, compare scores and read both rationales before resolving any disagreement. If Phase C did not run, choose using the rubric and say that no cross-judge ran.

Choose the artifact a future maintainer can extend most easily without breaking invariants. If two artifacts are tied, prefer the clearer boundary or smaller API, per the Laziness Protocol.

## Phase E: Graft

Review each candidate you did not choose for changes worth incorporating into the base. Usually, choose one or two changes per candidate, not most of the artifact. Adapt each change by hand to fit the design of the combined artifact, per the **redesign-from-first-principles** principle skill. Do not copy changes without adapting them.

If the candidates agree on one design, note the agreement and use that design without combining artifacts. If the designs differ substantially, the brief in Phase A did not give enough direction. Clarify the brief and rerun the arena rather than combining incompatible designs.

## Phase F: Verify

Verify the combined artifact as you would any other output, per the **prove-it-works** principle skill. If verification finds a problem the arena missed, check why. If the framing was wrong, revise it in Phase A and rerun the arena. If a candidate caught the problem and you missed its fix, return to Phase E. Do not work around the problem.

## Outputs

Return one combined artifact and a short note. Name the base and explain why you chose it. Include the cross-judge's verdict or why Phase C did not run. List what you incorporated and from which candidate, and explain what you rejected and why. Report replacements, dropouts, the final candidate count, and the verification result.
