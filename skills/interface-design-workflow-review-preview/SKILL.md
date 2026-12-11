---
name: interface-design-workflow-review-preview
description: "Package and verify a working HTML preview with its reference and layout comparison. Share it for review and record explicit approval before a new visual direction replaces production UI."
hide: true
---

# Review an HTML preview

For a new interface or a new look and feel, get explicit approval before editing production UI. A design request or silence does not grant approval. If the user requests a preview only, share the review and stop.

## Prepare the review

Use the [review entry reference](references/review-entry.md) to write a local HTML review outside production routes. Include the working preview, reference capture, and layout comparison. Make the review open without a server or a build.

## Verify the review

1. Open the review in a fresh browser session at the normal and smallest sizes. Open the preview, reference, and comparison. Check that all three images render and that switching views preserves work.
2. Perform the task, make a likely mistake, and recover with the intended input. Check the target, result, and next action. Confirm that an object outside the action's scope stays unchanged. If a cue is out of view, reach it without losing the target.
3. Reopen the state that decided the layout at the smallest size. Check that actions are reachable, necessary copy is intact, and [formatted values fit after blur](../human-interface-design/evaluation/checks.md#check-formatted-values).
4. Fix missing review files, failed images, blocking dialogs, covered controls, clipped values, and errors that name the wrong object. Repeat the affected checks. A bare app link or a reference panel inside the app does not count as a review entry.

## Share the review and record approval

Share the local review and preview `DESIGN.md` paths. Give the user one action to try and a case where the result should differ. State what you simulated. If an [appearance blocker](../interface-design-workflow-review-appearance/SKILL.md) remains or you could not render the screen, mark the review as a draft, not ready for approval.

For requested implementation, check [what the approval covers](../human-interface-design/workflows.md#choose-the-outcome). Present only decisions outside that scope, including a changed interaction on the same platform. Record the approved version, interaction, platforms, and constraints in the existing review. Carry the agreed visual decisions into the product specification within scope. Do not copy rejected variants or study notes.
