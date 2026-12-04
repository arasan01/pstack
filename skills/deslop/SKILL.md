---
name: deslop
description: Remove AI-generated code slop and edit Japanese prose without changing facts or meaning. Use for deslop, code cleanup before commit, Japanese writing/editing/review, or stop ai slop jp.
---

# Remove code and prose slop

## Scope

Identify what the request covers before editing. For code cleanup, review the diff against the PR base or requested revision, including related prose. For writing, PR-body, or prose review, work only with the requested text. Don't edit source code. If the request is review-only, report findings without rewriting.

## Code

Remove these patterns from the scoped diff:

- Comments that add no information or don't match the local style.
- Defensive checks or try/catch blocks that don't belong on trusted code paths. Preserve validation at external boundaries.
- Casts to `any` used only to bypass type issues.
- Deeply nested code that can be simplified with early returns.
- Other patterns inconsistent with the file and surrounding codebase.

## Prose

Apply [unslop](../unslop/SKILL.md) to the requested prose. For Japanese, also read and apply the [Japanese prose rules](references/japanese-prose.md), adapted from `stop-ai-slop-jp`. Clarify who did what before editing structure, word choice, or punctuation. Apply the rules as you draft replies and PR text, not just when you revise them.

Do not invent an actor, opinion, experience, emotion, test result, or benefit. Keep existing uncertainty. Don't add hearsay to verified facts. Keep code, identifiers, commands, paths, logs, URLs, and direct quotations unchanged.

## Guardrails

- Keep code behavior unchanged unless fixing a clear bug within the requested scope.
- Keep prose facts, conditions, guarantees, warnings, and intended meaning unchanged.
- Prefer minimal, focused edits over broad rewrites.
- Return the revised prose alone for a prose-edit request unless an explanation was requested. For code cleanup, keep the final summary to one to three sentences.
