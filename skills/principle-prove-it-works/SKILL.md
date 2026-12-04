---
name: principle-prove-it-works
description: "Apply after completing a task, before declaring done. Verify against the real artifact (run the feature, read the actual value, inspect the diff), not a proxy, self-report, or 'it compiles.'"
hide: true
---

# Prove It Works

Verify every output directly. Run the feature, read the actual value, or inspect the diff. File modification times, self-reports, cached output, and "it compiles" do not count. If a check fails, question how you observed the result before blaming the system.

Script the check when you can. Prefer a deterministic comparison you can rerun to a one-time inspection. Keep the output where the human can see it. Commit the output only if someone must be able to audit the evidence later.

Verify the process against the authoritative record, not a copy or an agent summary. Check that a failing probe failed for the reason you predicted. A convergence check must observe behavior the old artifact cannot produce.
