---
name: no-comments
description: "Spawn the comment-sicko subagent, fix accepted findings, and offer encodings for claimed constraints."
---

# No comments

Ask comment-sicko for an independent review and give weight to its judgment. Act only on findings you accept.

## Scope

Review the files or diff the caller supplied. Otherwise, review the current diff against the base branch, including the working tree. Use `main` if no base branch is specified.

## Steps

1. Call native `task` with `agent: "comment-sicko"` if that specialist is available. Otherwise, use `agent: "reviewer"` with the instructions at `skill://poteto-mode/references/agents/comment-sicko.md`. Open the URI with native `read`. Do not resolve it relative to the target project's working directory. Give the reviewer the scope and explicitly ask for a report without edits. Do not restate the reviewer's rules.
2. Inspect the report. Reject edits outside the assigned scope and deletions that lack evidence. Keep a comment only if it describes a current constraint you cannot control. Trace the named symbol or call. Use `skill:why` if deciding whether to keep it depends on the decision history. Check for lint and TypeScript suppressions the reviewer missed. Retain actionable `MUST KILL` flags for code that hides correctness or safety issues. Restore only the exact exceptions you can prove within scope. If needed, rerun one rejected review with a narrower brief.
3. Fix straightforward accepted findings by deleting a dead path, dropping a parameter, or using the API directly. If any fix needs a design, run `/architect` once for the accepted findings and the surrounding code. Stop the architecture work after the sketch. Implement the fix in step 4.
4. Implement the smallest root-cause fix within scope. Remove every named workaround. If the root cause is outside scope, make the smallest fix you can within scope and report what remains open. Use **principle-fix-root-causes** and **principle-redesign-from-first-principles** as guidance, not permission to expand the scope or fix instances outside it. Do not add guards that only mask symptoms.
5. Constraint comments include `do not remove`, `do not change wording`, or `talk to X before changing`. Keep comments that describe constraints you cannot change. Offer the least costly way to enforce the constraint within scope: a type, a runtime check, a test, or a CI lint rule. In interactive runs, wait for approval. Unattended runs and evals require the caller's approval in advance. If approved, enforce the constraint before deleting the comment. Otherwise, delete the comment, report that the constraint remains unenforced, and outline any work outside scope.
6. Report the deletion count, restored comments, reruns, architecture sketch, fixes, proposed and implemented enforcement, unenforced constraints, and other open work.
