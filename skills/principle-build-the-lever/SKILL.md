---
name: principle-build-the-lever
description: "Apply to non-trivial edits, migrations, analyses, and checks. Give reviewers a way to repeat the work or verify the result. Reuse an existing tool when it covers the decision."
hide: true
---

# Build the Lever

Identify what a reviewer needs to reproduce. Reuse a project command if it does the work or proves the result. Otherwise build the smallest tool that covers the gap. Even a one-time migration needs a repeatable check.

- For a mechanical change, work one example by hand. Compare the automated result with that example and check that a second run makes no further changes.
- When edits require judgment, automate the check instead. For example, after rewriting links by hand, check that every target resolves.
- Prefer a deterministic tool to delegation. If workers need judgment, give them the same read-only instructions, scope limits, and checks.

Give reviewers the command and the expected result. Include any new tool they need in the change. Leave out scratch scripts and skip automation for a couple of obvious edits.
