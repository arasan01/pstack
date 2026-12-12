---
name: figure-it-out
description: "Design a checkable workflow for a migration or multi-part task that no existing playbook covers. Execute only the requested work. Use for skill:figure-it-out or 'figure it out'."
---

# Figure it out

Use the closest playbook in `skill:arasan01-mode` for each part it already covers. Supply the missing decisions between them. A large change with a known procedure does not need a second plan.

## Phase A: Frame

Trace the current behavior. Name the result the user will observe, what must remain unchanged, and the strongest evidence against your preferred approach. Estimate the work from the actual targets and dependencies. Identify anything you cannot inspect or verify.

For example, moving a queue to a new storage engine is not finished when both stores contain the same number of records. Can a worker resume an interrupted job without losing or duplicating it? Check identity, ordering, and retry behavior where the consumer depends on them.

For a long run, share the tradeoff and the first decision that could change the plan. Continue reversible work within scope. Reserve approval for decisions the user owns.

## Phase B: Design the workflow

Start with the uncertainty that could invalidate the most work. Identify the input, expected result, and failure condition for each unit. Use the project's existing checks where they distinguish the outcomes. Before a migration, preserve the baseline and define how to stop safely if a check fails.

- For an unsettled structural choice, use `skill:architect`. Use `skill:arena` when competing implementations would settle it and implementation is authorized.
- For independent work, use `skill:swarm` within native limits. Keep coupled changes with one owner.
- For several PRs, record each base, dependency, owner, and required evidence. Distinguish permission to prepare, publish, and land.

Put these decisions in the existing plan. For a plan-only request, return it with the checks and unresolved choices. Stop before execution.

## Phase C: Run the loop

For each unit, state what observation would change your mind. Make the smallest change that tests the hypothesis. Check the result before dependent work starts. Inspect delegated artifacts against the same requirement. Follow the parent workflow's independent review rules.

- **Verified:** the intended consumer produced the expected result and the required invariants held.
- **Not verified:** the check exposed a failure. Isolate the cause. Remove only your unsuccessful changes without disturbing other work.
- **Inconclusive:** the evidence cannot distinguish success from failure. Improve the observation or report the missing capability. Do not relax the requirement.

If a check passes on a known bad input, repair the check within scope before relying on it. When several fixes fail for the same reason, test the shared assumption instead of repeating the change.

## Phase D: Keep the audit trail

Use `skill:show-me-your-work` for long or unattended runs. Record decisions, evidence, reversals, and blockers in one local log. Do not publish it by default. At a checkpoint, explain what changed the plan and which decisions remain open.

## Phase E: Verify and hand back

Exercise the original outcome across unit boundaries. Check the actual revision and base before accepting evidence from another branch. Where a recurring failure can be prevented mechanically, prefer a focused check over another reminder.

Return the result, decisive evidence, and outstanding limits. Link the plan or decision log if used. Distinguish completed local work from anything published or deployed.
