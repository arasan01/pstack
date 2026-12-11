### Bug fix

**You own this task. Plan, review, verify.** Delegate investigation and fixes under native delegation rules.

Be scientific. Every shipped line traces to runtime evidence. Belt-and-suspenders that "might help" is a hypothesis, not a fix. It does not ship. When evidence refutes a hypothesis, revert what it motivated. The smallest change the evidence justifies ships, nothing more.

1. Treat the user's reported failure and observations as ground truth. Do not rerun a reported check merely to confirm it. Use the matching project driver to construct the reproduction or collect evidence needed to distinguish causes. Ask the user only after exhausting available controls and naming the specific unreachable target. If the trigger is intermittent, synthesize it, tighten conditions, or instrument an authorized instance.
2. Trace the failure through the affected feature using [pre-change grounding](../SKILL.md#before-choosing-a-change). Use `skill:why` for regression history. Test competing hypotheses, starting with observations that rule out the most candidates. If state is unclear, inspect runtime diagnostics or instrument an authorized instance. Use native watcher or scheduler capabilities for a long hunt. Confirm the surviving mechanism with runtime evidence before planning the fix or fanning out for design review. The sketch does not replace the reproduction.
3. Plan the fix. Use `skill:architect` for changes to ownership or interfaces. For a UI bug, follow `/skill:human-interface-design` on the affected path. Preserve the approved design unless the fix requires a new direction. Use `skill:tdd` when requested or when a cheap local regression test is available. If the user requested only the failing test, return the test and observed failure without fixing the bug. Delegate only when native policy permits.
4. Verify on the same surface. The original repro now passes. "Inconclusive" or wrong-surface is not a pass. Flag it. Unit tests show branch behavior, not bug absence.
5. Keep the reproduction and fix together in a verifiable change. If a PR is authorized, follow [Opening a PR](opening-a-pr.md).

**Reply:** what was broken, root cause, fix, how you verified. Quote the decisive failing and passing output, trimmed to the assertion and the counts.
