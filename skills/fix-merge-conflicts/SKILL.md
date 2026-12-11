---
name: fix-merge-conflicts
description: Resolve merge conflicts non-interactively, validate build and tests, and finalize conflict resolution
---

# Fix merge conflicts

## Trigger

Use this skill to resolve conflicts in an authorized integration. For a conflict assessment, identify the affected paths and competing changes without starting an integration, editing, or staging files.

## Workflow

1. Check `git status` for the active operation, branch, and unrelated local work. Identify both revisions. If no operation has started, use only the integration method and target the caller authorized.
2. Inspect `git ls-files -u` and the changes on each side relative to the common ancestor. Include rename, deletion, and binary conflicts that have no markers. During a rebase, `ours` refers to the history built so far and `theirs` to the commit being replayed.
3. Preserve both changes where their intent is compatible. If one side moved a function and the other fixed it, apply the fix at the new location. Check for new callers on both sides. Compilation alone cannot settle a conflict between incompatible public behaviors. Leave that path unresolved and explain the decision needed.
4. Resolve manifests first. Regenerate lockfiles with the project's package manager and pinned version. Investigate unrelated dependency changes rather than staging them.
5. Stage only the resolved paths. Preserve unrelated edits and the user's staged work. Check for remaining unmerged entries and conflict markers. Inspect the staged diff for lost changes.
6. Compile the code, run the linter, and run the relevant tests. Include a check that exercises both sides together. If a conflict prevents a check, say which one.

## Guardrails

- Keep edits local to the integration. Avoid unrelated refactors. Never discard local work to get a clean checkout.
- Stop at staged resolutions unless the caller explicitly authorized completing the operation. Do not abort an existing operation without permission. Never push or tag during conflict resolution.

## Output

List resolved and unresolved files separately. Explain consequential choices, report build, lint, and test results, and name the operation still in progress, if any.
