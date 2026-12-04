---
name: fix-merge-conflicts
description: Resolve merge conflicts non-interactively, validate build and tests, and finalize conflict resolution
---

# Fix merge conflicts

## Trigger

Use this skill when a branch has unresolved merge conflicts and needs to build again.

## Workflow

1. Identify every conflicting file from git status and the conflict markers.
2. Make the smallest correct edit to resolve each conflict.
3. Preserve changes from both sides when safe. Otherwise, choose the version that compiles and keeps public behavior stable.
4. Use the package manager to regenerate lockfiles instead of editing them by hand.
5. Compile the code, run the linter, and run the relevant tests.
6. Stage resolved files and summarize key decisions.

## Guardrails

- Keep changes minimal and readable.
- Do not leave conflict markers in any file.
- Avoid broad refactors while resolving conflicts.
- Do not push or tag during conflict resolution.

## Output

- Files resolved
- Notable resolution choices
- Build/test outcome
