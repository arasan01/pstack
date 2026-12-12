---
name: babysit
description: Watch an open PR, fix failing CI, handle straightforward review comments, and drive it to a mergeable state. Use after opening a PR when the user wants ongoing maintenance without re-prompting.
---

# Babysit a PR

Maintain a single PR using `gh` and the current session's tools.

Inside arasan01-mode, use the [Babysit playbook](../arasan01-mode/playbooks/babysit.md) instead, including for status requests. It owns mode declaration, stack safety, and `watch-pr`. In that playbook, report conflicts to the branch owner and stop. The steps below apply only to standalone maintenance.

## When to use

- Start on `skill:babysit` or an explicit request to maintain one open PR.
- For "Is CI green?", read the current status once and stop. For "What did reviewers say?", use `skill:get-pr-comments`. Neither request authorizes edits or retries.
- If you are a subagent that opens a PR, return to the parent without starting this workflow. The parent decides whether to start it.

## Steps

1. **Fetch PR state.**

   ```bash
   gh pr view <number> --json number,title,state,isDraft,headRefName,headRefOid,headRepositoryOwner,baseRefName,mergeable,reviewDecision,statusCheckRollup,mergeStateStatus,comments,reviews
   ```

   Confirm the repository, PR, and head before editing. Stop if the PR closes or merges. If the head changes, refresh the diff, threads, and checks before acting on earlier evidence.

2. **Triage in priority order.**
   - For `mergeStateStatus == DIRTY`, use `skill:fix-merge-conflicts` only if branch integration is in scope. Otherwise, report the conflict to the branch owner.
   - For failing checks, use `skill:fix-ci` to identify failures the PR caused. Count each fix, push, and recheck against the three-round limit below.
   - Use `skill:get-pr-comments` to find outstanding requests. Check each against the current head. Make mechanical changes you agree with and quote the relevant comment in the commit message. A local rename may be mechanical. Renaming a public field requires a compatibility decision.
   - For automated reviews, follow [Bugbot triage](../arasan01-mode/references/bugbot-triage.md). Ask by default on security, data, and high-severity findings. Leave ambiguous requests unresolved and explain the proposed response.

   Verify the fixes before committing. Push only to the authorized head branch. Reply and resolve threads only when authorized. Cite the pushed SHA or the evidence that disproves the claim. If publication is outside scope, return the local changes and proposed replies.

3. **Watch pending work.** Use `gh pr checks <number> --watch` while CI runs. Refresh the PR and threads when the watch returns. While waiting for a reviewer, check every 20 to 30 minutes with an available scheduler. If you cannot continue watching, report what is pending.

4. **Stop at the agreed outcome.** Report readiness only for the current head after all checks pass, every comment is resolved, and the branch merges cleanly. Account for draft status, required approvals, and branch rules. Unknown mergeability is pending. Stop after three unsuccessful fix rounds or when the next action needs a design decision or permission. Never merge as part of babysitting.

5. **Report.** Link the PR, identify the checked head, and cite each fix by SHA. Explain which comments remain open and what still prevents a merge.

## Hard rules

- Do not rewrite history on a branch others may have pulled. Rebase or force-push only on your own unshared branch with explicit approval.
- Do not change a test's expected values just to make it pass. Change an assertion only when behavior has changed and the assertion still expects the old behavior.
- Never skip hooks (`--no-verify`).
- Never bypass a failing check by marking it as not required.
- Run `gh pr ready` only with authorization, green checks, and no unresolved review comments.

## Cross-refs

- Opening a PR does not start this workflow. Inside arasan01-mode, start the Babysit playbook only when asked.
- If the diff is contested, use `skill:interrogate` before opening the PR.
- Use `skill:unslop` on PR comments, commit messages, and status reports.
