---
name: fix-ci
description: Find failing PR checks, inspect logs or external check links, and apply focused fixes
---

# Fix CI

## Trigger

Use this skill when CI checks fail on a branch or PR.

## Workflow

1. Resolve the active PR and inspect `gh pr checks --json name,bucket,state,workflow,link`.
2. Inspect failed jobs and identify the first error you can act on. Use GitHub Actions logs if available. Otherwise, use the check link to identify the failing command or service.
3. Apply the smallest safe fix.
4. Push the fix and recheck the PR's checks. Repeat until CI is green.

## Guardrails

- Fix one actionable failure at a time.
- Prefer minimal, low-risk changes before broader refactors.
- Use `gh pr checks` as the authoritative source for the PR's overall CI status.

## Output

- Primary failing job and root error
- Fixes applied in iteration order
- Current CI status and next action
