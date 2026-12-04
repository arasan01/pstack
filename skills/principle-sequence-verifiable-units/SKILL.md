---
name: principle-sequence-verifiable-units
description: "Apply to multi-step work (sweeps, migrations, runs of similar edits) and to how you stack commits and PRs. Break work into small units that each end in a verifiable state, check each before the next, and order delivery so the sequence proves itself to a reviewer."
hide: true
---

# Sequence work into verifiable units

Break the work into small units, each with a checkable result. Do not advance until the current unit passes its check.

For a sweep, migration, or series of similar edits, start each unit in a known-good state. Make one change and run the check before moving on. Run the check even when a tool makes the edits.

Deliver the failing test before the fix, the removal before the redesign, and the baseline before the change you want to measure. Each commit must be able to land on its own.
