---
name: tdd
description: "Use for /skill:tdd, explicit requests for TDD, a failing test, or a regression test, or a bug with an obvious inexpensive local test. Otherwise skip this workflow, especially when reproduction requires costly integration setup."
---

# TDD Bug Fix

Write a focused test before changing production code. For a bug, require the reported behavior to fail the test. For a new behavior requested with TDD, show that the existing product lacks the promised result.

If the user asked only for a failing test, stop after demonstrating the expected failure. If a fix already exists, use an isolated pre-fix revision when available. Never undo the user's changes to manufacture a failure.

If a test would require extensive setup, brittle mocks, slow end-to-end infrastructure, production-only state, unclear reproduction steps, or large unrelated fixture changes, do not add it. Use the closest useful verification instead.

## Workflow

1. **Understand the bug.** Identify the intended behavior, current behavior, affected path, and smallest observable reproduction.
2. **Choose the narrowest executable check.** Prefer the closest unit, component, integration, or regression test the code path already uses. If no practical option is obvious, do not create a test setup just to follow this workflow.
3. **Write the failing test first.** Assert the promised result through a consumer entry point. For example, retry a save with the same request ID and read back exactly one record with the expected contents. Counting calls to a private helper cannot show whether the save persisted twice.
4. **Run the new test before fixing.** Confirm it fails for the intended reason. Quote the actual error or mismatch rather than the assertion line. An unexpected exception or an unrelated empty result can fail the same assertion. Only the predicted mismatch proves that the test measures the bug. If the test passes or fails for another reason, correct the test or reproduction before editing the implementation.
5. **Implement the requested behavior.** If the brief ends at the failing test, stop here. Otherwise make the smallest production change that satisfies the intended behavior while preserving nearby contracts.
6. **Rerun the regression test.** Use the same command, inputs, and assertions. Confirm the runner selected the test and it passed rather than skipped. If you refactor within scope, repeat the check afterward.

## If a Failing Test Is Impractical

Use the closest executable regression check instead: a targeted script, manual reproduction command, browser automation, snapshot comparison, log assertion, or focused integration check. If the user required a failing test and you cannot produce one, explain the blocker before changing production code. A substitute check does not satisfy that requirement.

Prefer no new test over a bad test. A bad test is one that mostly tests mocks, encodes current implementation details, depends on timing or unrelated global state, needs expensive infrastructure for a small fix, or would be deleted immediately after proving the fix.

## Guardrails

- Do not change tests merely to match a wrong implementation.
- Do not weaken existing assertions unless the expected behavior has genuinely changed and the reason is clear.
- Keep the regression test focused on the bug. Avoid broad fixture churn or unrelated coverage expansion.
- For a race, control the ordering at an existing boundary instead of sleeping or retrying until the test passes. If you cannot force the interleaving, report the runs and failures without claiming a deterministic reproduction.
- If the bug exposes a broader class of failures, finish the focused regression check before considering related cases. Do not expand the brief or publish changes without authorization.

## Final Response

Report the verification evidence:

- Name the test or executable check that failed before the fix. Quote the relevant part of its failure.
- For an authorized fix, give the command and result after the change. Name any nearby validation you performed. For a failing-test-only request, say that production code is unchanged.
- If you could not show a failure before the fix, explain why and describe the closest regression check you used instead.
