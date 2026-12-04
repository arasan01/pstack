---
name: figure-it-out
description: "Design an auditable playbook when no narrower one fits: a large migration, an ambitious multi-part change, or work a human reviews after stepping away. Scales rigor to the task, runs a hypothesis loop, and logs decisions. Use for /figure-it-out or 'figure it out'."
---

# Figure it out

Use the shared guidance in `skill:poteto-mode` within the accepted brief. Reading it does not start another workflow or select an agent or model.

When no playbook fits the task, design one before writing code. Define phases with checks suited to the risk. Test each hypothesis and record the decisions so a reviewer can audit the work later.

## Start

Read the Principles section of **poteto-mode**. The accepted brief and native policy determine which work you coordinate or perform. Record that work in the existing plan. If you have an assigned subtask, reuse the parent's plan and grounding. Design or execute only your assigned part without duplicating whole-task todos. The invocation type does not grant additional authority or permissions.

## Phase A: Frame

Investigate the current state before committing to the run. Do not start until you can state all of the following:

- A testable condition that can show whether the work is done or not, per the **prove-it-works** principle skill.
- An estimate of the units of work and effort, plus any blockers you found.
- The required checks and artifacts. Default to more rigor. Use stricter checks for irreversible decisions and changes with wide effects. Use fewer checks for reversible, low-risk steps.

Present the framing and tradeoffs before committing to a long run. Proceed with reversible work per the **never-block-on-the-human** principle skill, but include one checkpoint for a run that takes several hours.

## Phase B: Design the workflow

Split the work into self-contained units that can land independently. Investigate the riskiest unknown first. Set up the foundation and verification before adding features, per the **foundational-thinking** principle skill.

For work that spans several PRs, state the dependency order, the owner and acceptance evidence for each unit, and which actions the operator authorized for publication or landing. Inspect the current artifact, head, and base before accepting a unit. Keep those records in the existing plan and PRs.

- Set up the verification tools and record the baseline before starting the work. Compare the old and new values.
- For irreversible decisions, use `skill:architect`. Compare alternatives through `skill:arena` when the choice is large or contested. Skip the design round when the design is already settled.
- Run only independent units in parallel. Give each worker its own worktree or branch, per the **separate-before-serializing-shared-state** principle skill. Use only as many workers as the work needs. Follow native agent policy for delegation.
- Record the phases you designed so the human can review them.

When execution is authorized, add the steps to the existing plan. Run the assigned units as described in Phase C and add a Phase D log row as each step lands. For a workflow-design-only request, return the playbook and stop.

## Phase C: Run the loop

For each unit, state the hypothesis and make the smallest change. Check the completion condition against the real artifact. Keep the change if it moves the work toward that condition. Otherwise, revert it. Verify each unit before starting the next, per the **sequence-verifiable-units** principle skill.

- Check the artifact itself rather than relying on a self-report. If a check passes unexpectedly easily, question the measurement before drawing conclusions about the system.
- Assign a judge to delegated work. If a worker satisfies the check without meeting the requirement, reset the work and tighten the contract. If the check itself is wrong, fix it in a separate change. Do not bypass it.
- Record one verdict: VERIFIED, NOT VERIFIED, or INCONCLUSIVE. An inconclusive result does not count as a pass. Report negative results.

## Phase D: Keep the audit trail

Log the run with the **show-me-your-work** skill. Work that uses this playbook usually warrants committing the log so the reviewer can read it in the PR. The log explains the decisions behind the diff.

## Phase E: Verify and hand back

Check the Phase A completion condition on the whole product, not only on the verification tools. If the same correction recurs, enforce it with a gate, a lint rule, a check, or a script, per the **encode-lessons-in-structure** principle skill.

Return the playbook, the chosen level of rigor and why, and the path to the decision log. State which parts of the completion condition you verified and what remains open.
