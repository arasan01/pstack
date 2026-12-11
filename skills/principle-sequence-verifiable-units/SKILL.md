---
name: principle-sequence-verifiable-units
description: "Apply to multi-step work (sweeps, migrations, runs of similar edits) and to how you stack commits and PRs. Break work into small units that each end in a verifiable state, check each before the next, and order delivery so the sequence proves itself to a reviewer."
hide: true
---

# Sequence work into verifiable units

Choose the smallest unit with an observable result. A signature change and its callers can form one unit. For a sweep, check a representative change before applying the same operation across the remaining batches.

Start with a known baseline. Define the check for each unit and require it to pass before dependent work proceeds. Check automated edits too. If a check fails, isolate the failing unit before expanding the change.

Distinguish work order from delivery order. Observe a regression test fail before the fix when applicable, but deliver them together if the test alone would break the build. Capture a measurement baseline before changing the measured code. Keep each commit independently landable on its base.
