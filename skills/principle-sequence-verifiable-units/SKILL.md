---
name: principle-sequence-verifiable-units
description: "Group work into independently verifiable changes for sweeps, migrations, and stacked commits or PRs."
hide: true
---

# Sequence work into verifiable units

Choose the smallest unit with an observable result. Keep a signature change and its callers together. Define what would prove each result, including automated edits.

Follow the active verification policy for timing. If checks must wait until editing ends, group dependent edits into one verification pass. Otherwise, check a completed unit before relying on its result. For a sweep, a representative check can catch a faulty transformation before it spreads. Isolate failures before expanding the change.

Distinguish work order from delivery order. Observe a regression test fail before the fix when applicable, but deliver them together if the test alone would break the build. Capture a measurement baseline before changing the measured code. Keep each commit independently landable on its base.
