---
name: principle-prove-it-works
description: "Apply after completing a task, before declaring done. Verify against the real artifact (run the feature, read the actual value, inspect the diff), not a proxy, self-report, or 'it compiles.'"
hide: true
---

# Prove It Works

Match the check to the claim. A diff can show that a setting changed. To show that the service uses it, observe the running service. A successful build establishes compilation, not runtime behavior.

Run required checks and the narrowest additional checks that cover the affected behavior, callers, and requested edge cases. Once the evidence covers the claim, stop testing. Repeat or broaden checks only for a changed artifact or dependency, a failure, a concrete gap in coverage, or a required verification step.

Prefer a repeatable comparison to a one-time inspection. Use fresh results for the artifact under review. Share the relevant evidence without exposing sensitive data. If a check needs permission or a tool you lack, report exactly which claim remains unverified.

Verify the process against the authoritative record, not a copy or an agent summary. Check that a failing probe failed for the reason you predicted. A convergence check must observe behavior the old artifact cannot produce.
