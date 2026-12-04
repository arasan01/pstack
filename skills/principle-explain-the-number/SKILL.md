---
name: principle-explain-the-number
description: "Apply before you measure, and before you trust, report, or act on a number you measured: a speedup, a regression, a throughput, a latency, or an eval result. Find what limits it, and rule out that it measured something other than the work you think."
hide: true
---

# Explain the Number

- **Write down the decision before the run.** Identify the result that would change the decision and state the threshold and noise floor. Stop if the run-to-run spread exceeds the effect.
- **Ask "why not double?"** Use a profile or counters from a run to identify the resource or code path that limits the result. Reading the code can suggest a limit, but it does not establish one.
- **List other things the number could be measuring.** Consider errors, skipped or cached work, code that never ran, an untuned side, noise, or a piece too small to matter. Rule out each with evidence.
- **Keep the run count, the spread, and the limiter with the number.**

For a performance number, run the [benchmark-checklist](../benchmark-checklist/SKILL.md) skill. For an eval result, ask whether every run did the task, whether the gap holds across trials and models, and whether the scenario matters.
