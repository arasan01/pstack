---
name: fix-ci
description: Find failing PR checks, inspect logs or external check links, and apply focused fixes
---

# Fix CI

## Trigger

Use this skill for failing branch or PR checks. For "Why did CI fail?", diagnose and stop before edits or retries. For a repair, follow the caller's limits on changes, pushes, and retries.

## Workflow

1. Confirm the repository, branch, and head SHA. For a PR, use `gh pr checks <number> --json name,bucket,state,workflow,link`. For a branch without a PR, find its run by head SHA. Check whether the job tested the head or a merge with the base.
2. Open the failed job, not just the workflow summary. Use `gh run view <run-id> --job <job-id> --log-failed` for GitHub Actions or follow the external check link. Trace downstream cancellations to the first failed command. If logs are inaccessible, report the missing evidence rather than guessing.
3. Compare the error with the diff and relevant base runs. Check ancestry before attributing a failure to the base. A timeout while downloading dependencies does not justify changing an application test. A changed lockfile that requests a missing version may explain the download failure.
4. Fix one confirmed cause at a time. Run the affected command or the narrowest equivalent check. Never skip hooks, weaken required checks, or change expected values unless the intended behavior changed.
5. If authorized, push the verified fix and check the new head. Use `gh pr checks` for overall PR status. A local pass or a green run on an earlier SHA does not establish that CI passed.

## Guardrails

- For evidence of a transient service failure, allow one authorized fresh build. If it fails the same way, inspect the child logs before another action. Never retry until a failure disappears.
- Continue only while a confirmed, in-scope fix remains and the caller's round limit permits it. Stop on green, a blocked dependency, or a decision outside the brief. Return control to the caller for batching or publication.

## Output

Link the job and identify the tested revision. Give the first actionable error, its cause if established, and fixes in order. Distinguish local verification from remote status. Name the next action if checks remain pending or blocked.
