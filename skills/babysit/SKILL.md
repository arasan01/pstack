---
name: babysit
description: Watch an open PR, fix failing CI, handle straightforward review comments, and drive it to a mergeable state. Use after opening a PR when the user wants ongoing maintenance without re-prompting.
---

# Babysit a PR

Maintain a single PR using `gh` and the current session's tools.

Use the **Babysit** playbook ([`../poteto-mode/playbooks/babysit.md`](../poteto-mode/playbooks/babysit.md)) instead when working inside poteto-mode. The playbook owns mode declaration, the merge frontier, stack safety, and the `watch-pr` watcher. Outside poteto-mode, `/babysit` is the standalone entry point for one PR.

## When to use

- Outside poteto-mode, use this skill when the user explicitly asks you to keep an open PR's checks passing.
- The user invokes `/babysit` directly.
- If you are a subagent that opens a PR, return to the parent without starting this workflow. The parent decides whether to start it.

## Steps

1. **Fetch PR state.**

   ```bash
   gh pr view <number> --json number,title,state,mergeable,reviewDecision,statusCheckRollup,mergeStateStatus,comments,reviews
   ```

2. **Triage in priority order.**
   - Merge conflicts (`mergeStateStatus == DIRTY`): run the **fix-merge-conflicts** skill. Force-push only if the branch is yours and not shared.
   - Failing checks (`statusCheckRollup` entries with `conclusion: FAILURE`): run the **fix-ci** skill. Find the root cause. Fix the underlying code or test, then commit and push.
   - Review comments: run the **get-pr-comments** skill for the summary. Act only on feedback you agree with. If a comment has one mechanical answer, such as a rename, a guard clause, or a formatting change, make the edit and quote the comment in the commit message. If the comment calls for a judgment or the request is unclear, leave it unresolved and reply with what you would have done.
   - Review-bot comments (Bugbot and similar automation): decide whether to fix, dismiss, or ask before you act. Follow [`bugbot-triage.md`](../poteto-mode/references/bugbot-triage.md). Ask by default on security, data, and high-severity findings.

3. **Loop.** Choose how to check progress based on what is pending:
   - While CI runs, use `gh pr checks --watch`. The command blocks until checks finish.
   - While waiting for a reviewer, check every 20 to 30 minutes.
   - If no jobs or reviews are pending but you want to catch new comments, check periodically.

4. **When to stop.**
   - If the build is green, every comment is resolved, and the branch merges cleanly, report that the PR is ready.
   - If checks are still not fully green after three rounds of fixing, pushing, and rechecking, stop. Summarize what is still broken and hand control back to the user.
   - If the next fix requires a design decision, pause and ask the user in chat.

5. **Report.** List fixes, comments addressed, comments deferred and why, and the current PR status. Cite each commit by SHA.

## Hard rules

- Do not rewrite history on a branch others may have pulled. If a rebase or force-push looks necessary, get the user's approval first.
- Do not change a test's expected values just to make it pass. Change an assertion only when behavior has changed and the assertion still expects the old behavior.
- Never skip hooks (`--no-verify`).
- Never bypass a failing check by marking it as not required.
- Run `gh pr ready` only when all checks are green and no unresolved review comments remain.

## Cross-refs

- Opening a PR does not start this workflow. Inside poteto-mode, start the Babysit playbook only when asked.
- If the diff is contested, use `interrogate` before opening the PR. After opening, use Babysit if the user asks for ongoing maintenance.
- Use `unslop` on PR comments, commit messages, and status reports.
