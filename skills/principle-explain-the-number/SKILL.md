---
name: principle-explain-the-number
description: "Apply before you measure, and before you trust, report, or act on a number you measured: a speedup, a regression, a throughput, a latency, or an eval result. Find what limits it, and rule out that it measured something other than the work you think."
hide: true
---

# Explain the Number

Before the run, state the decision and the smallest difference that would change it. Estimate normal variation with repeated baseline runs if you do not know it. If the spread exceeds the effect, report the comparison as inconclusive.

Check what each run completed. A faster batch that skipped failed records does not establish a speedup. Compare errors, completed work, cache state, and settings before interpreting the gap.

For performance, follow `/skill:benchmark-checklist`. Identify the limiting resource or code path with profiles or counters, not source inspection alone. For an evaluation, inspect failures and check whether the gap holds across trials and the models you intend to cover.

Report the run count, spread, and limits of the evidence with the result. Distinguish an observed difference from its suspected cause.
