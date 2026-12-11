---
name: no-comments
description: "Spawn the comment-sicko subagent, fix accepted findings, and offer encodings for claimed constraints."
---

# No comments

Ask comment-sicko for an independent review and give weight to its judgment. Act only on findings you accept.

## Scope

Review the files or diff the caller supplied. Otherwise, review the current diff against the base branch, including the working tree. Use `main` if no base branch is specified. For a review-only request, stop after step 2 and report recommendations, not deletions. For cleanup, apply only accepted findings within the brief.

## Steps

1. Call native `task` with `agent: "comment-sicko"` if that specialist is available. Otherwise, use `agent: "reviewer"` with the instructions at `skill://poteto-mode/references/agents/comment-sicko.md`. Open the URI with native `read`. Do not resolve it relative to the target project's working directory. Give the reviewer the scope and explicitly ask for a report without edits. Do not restate the reviewer's rules.
   If neither reviewer can run, report the blocked review. Do not substitute your own verdict.
2. Check the report against the live code. Reject out-of-scope or unsupported deletions. Preserve the specialist's proven exceptions, including licenses, public API contracts, and current external constraints. Trace each named symbol or call. Use `/skill:why` when the decision history matters. If needed, rerun one rejected review with a narrower brief.

   Inspect lint and TypeScript suppressions even if the reviewer missed them. A style exception differs from a suppression that hides an unchecked nullable result. For correctness or safety issues, keep the `MUST KILL` flag on the exact symbol until the cause is fixed.
3. Fix straightforward accepted findings by deleting a dead path, dropping a parameter, or using the API directly. If a design is needed, run `/skill:architect` once for the accepted findings and surrounding code. Stop the architecture work after the sketch.
4. Remove each accepted workaround by fixing its cause within scope. Follow `skill:principle-fix-root-causes` and `skill:principle-redesign-from-first-principles`. If the cause lies outside scope, report the remaining work. Do not mask the symptom with a guard or remove a suppression while leaving the underlying error.
5. Check what a warning such as `do not change wording` protects. Preserve proven external constraints. For a rule the project controls, propose the least costly enforcement, such as a type, a runtime check, a test, or a lint rule. Wait for approval in interactive runs. Unattended runs and evals require advance approval. If approved, enforce the rule before removing the comment. Otherwise, delete only the accepted in-scope comment and report the unenforced rule.
6. Check the affected behavior and the diagnostics that the removed suppressions covered. Report the actual deletion count separately from proposals. Include restored comments, reruns, the architecture sketch, fixes, proposed and implemented enforcement, and remaining constraints or work.
