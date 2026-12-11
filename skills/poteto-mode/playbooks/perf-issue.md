### Perf issue

**You own the measurement story. Plan, review, verify the numbers.** Tie every fix to a measurement, don't read source instead of measuring.

1. Capture a baseline trace via the matching driver skill. Vet the baseline, and each later number, with the **benchmark-checklist** skill.
2. Trace the affected code using [pre-change grounding](../SKILL.md#before-choosing-a-change). Use it to form hypotheses, not to claim a performance ceiling without measuring.
   Try the performance mantras in order, cheapest first:
   1. Don't do it. Stop work whose result nothing uses rather than cheapening it.
   2. Do it, but don't do it again.
   3. Do it less.
   4. Do it later.
   5. Do it when they're not looking.
   6. Do it concurrently.
   7. Do it cheaper.

   When an earlier mantra meets the target, stop.
3. Plan the fix from the trace. If it crosses a function boundary, use **architect** first. Assign implementation under native delegation rules. Review the diff independently of its author and capture a post-fix trace.
   Apply the **sequence-verifiable-units** principle skill, verifying each attempt before trying the next.
4. Parse and compare the artifacts with tools for their format, per `playbooks/trace-forensics.md`. Use JSON-to-sqlite conversion only when a structured export fits. "Inconclusive" or wrong-surface is not a pass. Flag it.
5. If a PR is authorized, follow [Opening a PR](opening-a-pr.md) and cite the measurement.

For sustained improvement against a metric rather than a one-off fix, use the Hillclimb playbook (`playbooks/hillclimb.md`).

**Reply:** baseline number, post-fix number, delta, artifact path.
