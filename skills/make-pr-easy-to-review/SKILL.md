---
name: make-pr-easy-to-review
description: Prepare PRs for review by cleaning noisy history, improving PR descriptions, and adding reviewer guidance without changing code behavior. Use for "make this easy to review", "tidy this PR", "clean up commits", or "annotate the diff".
---

# Make PR Easy to Review

Help the reviewer understand why the PR exists, where to start, and what could go wrong. By default, preserve code behavior.

## Workflow

1. Identify the target PR from the URL the user supplied or from the current branch.
2. Inspect the commits, diff size, changed paths, generated files, and PR description.
3. Look for commits that obscure the change, a stale description, unrelated changes, mechanical edits mixed with logic changes, missing tests, or no clear place to start the review.
4. Propose a plan before rewriting history or force-pushing.
5. Make safe changes, then verify that the tree or diff still matches the intended code.

## History Cleanup

Only rewrite history when the user asks for it or agrees to the plan. Before rewriting:

```bash
gh pr view <PR> --json title,headRefName,baseRefName,state,commits
git fetch origin <headRefName> <baseRefName>
ORIGINAL_TREE=$(git rev-parse origin/<headRefName>^{tree})
```

Group commits by dependency order where it makes sense:

1. Schema or storage changes, or generated API definitions.
2. Core logic.
3. Wiring and integration.
4. UI or other user-visible behavior.
5. Tests.

After rewriting, verify that the tree still contains the same content:

```bash
echo "Original tree: $ORIGINAL_TREE"
echo "Current tree:  $(git rev-parse HEAD^{tree})"
git diff origin/<headRefName> --stat
```

Do not push if the tree changed unintentionally.

## Reviewer Guidance

When code behavior must stay the same, prefer changes to the PR description and review notes:

- Follow the shared [Opening a PR description policy](../poteto-mode/playbooks/opening-a-pr.md). Explain the intent, changed behavior, checks you ran, and any material risks or rollout instructions. Omit empty sections and the agent's step-by-step log.
- Separate core changes from generated or mechanical changes only when that gives the reviewer a useful entry point.
- Link issue trackers, dashboards, or design docs only when they explain a decision or provide relevant evidence the reviewer can access.

## Guardrails

- Never hide meaningful behavior changes in a cleanup.
- Do not bypass hooks unless the user explicitly asks.
- If notes cannot make a large PR practical to review, recommend splitting the PR.
