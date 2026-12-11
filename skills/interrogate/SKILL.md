---
name: interrogate
description: "Use for \"interrogate\", \"adversarial review\", \"multi-model review\", \"challenge this\", \"stress test this code\", \"find blind spots\", or \"tear this apart\". Multiple LLM reviewers challenge changes from independent angles."
---

# Interrogate

Use the shared guidance in `skill:poteto-mode` within the accepted brief. Reading it does not start another workflow or select an agent or model.

Independent reviewers look for failures in a change or design. Report proven findings. List serious risks that cannot be tested in a separate section. Do not apply fixes.

## Frame

Review what the user names. Otherwise, review the branch diff from its merge base with the base branch through the working tree, including relevant untracked files.

Use the user's message, commits, and PR description to state the intent in one paragraph. Resolve uncertainty from available context before asking the user. Stay within the requested scope and stop where the brief says to stop. A review does not authorize fixes or a PR.

Follow the accepted brief and native policy regardless of how the review started. For an assigned review, use the parent's plan and evidence that still applies. Review only the assigned scope and return a verdict without duplicating the parent's task list. A narrower brief does not grant permissions.

## Fan out

Use `/skill:arena` Phase A steps 3 and 4 and Phase B to choose native runners and isolated output locations. Give each reviewer the same revision and scoped working changes, including relevant untracked files. Use the project's isolated checkout mechanism. Otherwise, keep the source tree read-only and give each reviewer a separate temporary output location.

Launch independent reviewers in one `task` call with entries in `tasks[]`. Use `agent: "reviewer"` or user-configured review agents. Preserve native `modelRoles`, agent settings, `task.agentModelOverrides`, precedence, permissions, and fallback policy. Use the configured selection by default. Override the model only for an explicit model comparison or a request for a named model, and only after checking which selectors are available and supported. Disclose when you cannot confirm that the reviewers used distinct model families.

If fewer reviewers run than requested, report the shortfall. If no independent reviewer can run, report the review as blocked. A self-review cannot replace it.

Give each reviewer the scope, intent, paths to relevant context, a path for isolated output, and this brief:

> Look for failures in the change. Prove each finding against the real code with a failing test, a reproduction, or command output. For a design or plan, run an isolated prototype or run a check against the current tree. Keep source files read-only and store reproductions in your assigned worktree or temporary output location. Do not apply fixes. Respect execution restrictions. Do not use unsafe or production environments.
>
> For each finding, give the title, code location, exact command and relevant setup, observed output, and output expected under the stated intent. Explain why the difference matters. Do not rerun an operator-reported failure just to confirm it. Cite the operator's execution evidence instead. Exclude preferences, speculative future failures, and claims without execution evidence. A report may have no findings.
>
> If a concrete, serious risk cannot be tested safely or execution is prohibited, report it separately as Unverified. Include its code path, impact, missing evidence, and blocker. Do not present it as a proven finding.

## Verify

The root reviewer checks the evidence for each finding and explains how the failure conflicts with the stated intent. Do not accept a subagent's verdict or reviewer agreement as proof.

When safe and permitted, reproduce the failure in isolation. Use the reported command or an equivalent check of the same behavior. Record the command you ran, observed output, and expected output. Treat operator-reported failures as ground truth. Inspect the evidence and code path without rerunning the failure just to confirm it.

For a regression claim, compare the same case on the base and the reviewed revision when permitted. If both fail, check whether the change expands the impact or was meant to fix that case. Otherwise, record the pre-existing failure separately. If the baseline is unavailable, distinguish the observed failure from its unknown origin.

Keep only failures with execution evidence that contradict the intent. Merge findings with the same root cause and credit each reviewer. Explain why you dropped incorrect, irrelevant, or unsupported claims. Put serious risks under Unverified when safety, permissions, or missing prerequisites prevent execution.

Skip arena Phases C, D, and E. Include every proven root cause, regardless of who found it. Stop after the report. Do not apply fixes.

## Output

- **Intent**: the stated goal and review scope.
- **Findings**: each proven root cause, code location, exact command and setup, observed and expected output, impact on the intent, evidence source, and adversaries that found it. Say "no verified findings" when none survive.
- **Dropped**: each adversary's count of dropped claims and the reasons.
- **Unverified**: concrete serious risks without execution proof, their evidence gaps, and why execution was blocked. Say "none" when there are no blocked risks.
