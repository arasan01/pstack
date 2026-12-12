---
name: arena
description: "Compare independent solutions to the same task and deliver one verified result. Use for skill:arena, 'arena this', or a design choice where competing approaches would change the outcome. Use swarm for separate assignments."
---

# Arena

Use this when several people could satisfy the same request in different ways. For example, two implementations of a cache can differ in eviction strategy but must agree on when a stale value is allowed. If the assignments cover different parts of one system, use `skill:swarm` instead.

A candidate returns the assigned artifact and stops. The coordinator owns the comparison and integration. Follow `skill:arasan01-mode` for delegation and the user's stopping point.

## Phase A: Frame

1. Give all candidates the same task, starting revision, constraints, and observable outcome. State what must not change. Keep the grading rubric private, not the requirements.
2. Separate requirements that disqualify a result from criteria that rank valid results. Pick three to six concrete criteria. Decide how to break ties before reading the outputs.
3. Use native agent selection. For a requested model comparison, check that each requested model actually ran. Do not substitute silently or claim model diversity from agent names.
4. Give each writer an isolated checkout or separate destination. Keep the starting inputs identical. For a blinded evaluation, follow the [Eval playbook](../arasan01-mode/playbooks/eval.md) instead of exposing the comparison in names, prompts, or paths.

## Phase B: Fan out

Dispatch independent candidates together within native limits. Each receives the shared facts and its own destination, never another candidate's work. For a design comparison, request the main tradeoff with each artifact. For Eval, use the natural task prompt alone.

If a candidate drops out, record the gap. Replace it only if the brief and native policy allow it. With one usable artifact, verify it on its merits and report that no comparison was possible. With none, report what prevented a result.

## Phase C: Cross-judge

After writers finish, give a read-only `reviewer` the rubric and the artifacts, without candidate identities or your preferred answer. Use a confirmed different model family from the coordinator under native policy. For Eval, apply its stricter blinding and judge rules. If no eligible judge can run, say why. Scoring candidates does not replace a required independent correctness review.

## Phase D: Pick a base

Read the artifacts and check the mandatory behavior first. A fast cache that returns stale prices fails even if it wins every performance comparison. If none meets the requirements, identify the failing case before attempting a repair. Do not promote the highest-scoring failure.

Compare the remaining results criterion by criterion. Resolve disagreements with the judge against the evidence. For tied results, prefer the smaller interface that preserves the required behavior.

## Phase E: Graft

Keep the winning design intact unless another candidate solves a specific remaining problem. For example, reuse a failing input from a competing implementation without importing its incompatible state model. Taking nothing from the other candidates is valid. Different designs are a reason to compare, not a reason to rerun. Reframe only if candidates solved different problems.

## Phase F: Verify

Run the agreed checks on the integrated result. Recheck interactions between borrowed parts and the base. A candidate's passing checks do not cover a later combination. For a design-only request, check the proposed caller paths and constraints without implementing them.

## Outputs

Deliver one result. Explain the decisive tradeoff, material additions or exclusions, and verification. Account for candidate count, replacements, dropouts, and the judge's verdict or absence without repeating candidate reports.
