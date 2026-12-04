---
name: tdd
description: "Use only when the user explicitly asks for TDD, a failing test, or a regression test, OR when the bug has an obvious cheap local test target. Skip when the test path is unclear, expensive, integration-heavy, or not requested."
---

# TDD Bug Fix

When you can reproduce a bug with a focused, inexpensive test, write a regression test before editing production code. The test must fail before the fix and pass after it.

If a test would require extensive setup, brittle mocks, slow end-to-end infrastructure, production-only state, unclear reproduction steps, or large unrelated fixture changes, do not add it. Use the closest useful verification instead.

## Workflow

1. **Understand the bug.** Identify the intended behavior, current behavior, affected path, and smallest observable reproduction.
2. **Choose the narrowest executable check.** Prefer the closest unit, component, integration, or regression test the code path already uses. If no practical option is obvious, do not create a test setup just to follow this workflow.
3. **Write the failing test first.** Add the smallest focused test that would have caught the bug. The test should encode intended behavior, not mirror the current implementation.
4. **Run the new test before fixing.** Confirm it fails for the intended reason. Quote the actual error or mismatch rather than the assertion line. An unexpected exception or an unrelated empty result can fail the same assertion. Only the predicted mismatch proves that the test measures the bug. If the test passes or fails for another reason, correct the test or reproduction before editing the implementation.
5. **Fix the bug.** Make the smallest production change that satisfies the intended behavior while preserving nearby contracts.
6. **Rerun the regression test.** Confirm the test now passes.

## If a Failing Test Is Impractical

Use the closest executable regression check instead: a targeted script, manual reproduction command, browser automation, snapshot comparison, log assertion, or focused integration check.

Prefer no new test over a bad test. A bad test is one that mostly tests mocks, encodes current implementation details, depends on timing or unrelated global state, needs expensive infrastructure for a small fix, or would be deleted immediately after proving the fix.

## Guardrails

- Do not change tests merely to match a wrong implementation.
- Do not weaken existing assertions unless the expected behavior has genuinely changed and the reason is clear.
- Keep the regression test focused on the bug. Avoid broad fixture churn or unrelated coverage expansion.
- If the bug is flaky, make the test deterministic if possible. Document the observable result the test checks.
- If the bug exposes a broader class of failures, land the focused regression check first. Then consider covering related cases.

## Final Response

Report the verification evidence:

- Name the test or executable check that failed before the fix. Quote the relevant part of its failure.
- Name the test run that passed after the fix and any nearby validation you performed.
- If you could not show a failure before the fix, explain why and describe the closest regression check you used instead.
