---
name: maintain-formal-verification-skill
description: "Check whether a project's formal verification still describes the code after merges, refactors, or other changes that bypassed it. Use for /skill:maintain-formal-verification-skill or questions about a stale model. Distinguish verification drift from product bugs."
---

# Maintain a formal verification skill

Use this pass when changes bypassed a project's model checker, prover, or code-level verifier. For a change in progress, follow the project skill first. A passing model can describe code that no longer exists.

## Outcomes

Report the outcome for each check:

- **in sync** means the verification still describes the code and the check passes.
- **updated** means you corrected drift and reran the check. State whether it passed or exposed a bug.
- **bug** means the current code can violate the property. Report both **updated** and **bug** if correcting drift exposed the violation.
- **blocked** means you could not complete the check or establish what its result means. Name the missing evidence.

## Edit scope

Edit only the verification skill, models, harnesses, and property files. For a read-only assessment, report proposed changes without applying them. Edit product code only on request. Never weaken a property or model to make a failure disappear.

## Pass

1. **Find the checks.** Find the named skill or all project skills that verify properties of named code. If none exists, stop and point to `/skill:create-formal-verification-skill`. Collect each property, covered files and functions, bounds, assumptions, tool version, command, and sync commit. If the sync commit is missing, use the last change to the verification files as a search starting point. Disclose the substitution and check the whole mapping. That commit does not establish a prior pass.

2. **Run the existing check.** Record its result before editing. For TLA+, read every result with `/skill:statechart`. Keep the original configuration for comparison. If the baseline cannot run, record the error separately from any property failure.

3. **Read every change to covered code.** Compare the sync revision with the target. Read the intervening changes and commit messages. Include local changes separately. Follow renamed, split, or moved functions and look for new writers to guarded state. If history is unavailable, compare the full current implementation with the verification and report the missing history. Classify each change:
   - **No effect.** The change leaves the modeled behavior intact. Confirm that against the verification, not the commit message alone.
   - **Drift.** A branch, range, or atomic step changed. For example, a transaction split into a read and a write. The model must now permit other workers to act between them.
   - **Intended contract change.** A test, public contract, changelog, or decision in the commit explains the new promise. Cite it. A changed implementation alone is insufficient.
   - **Possible defect.** The old promise still applies, but a new path could break it. Preserve the property.

4. **Update from the code.** Map each changed action to its implementation. Preserve the boundaries of indivisible steps. Change a property only for an intended contract change. Record the old wording, new wording, and evidence. Keep the bounds unless they no longer describe the target. Explain any reduction and what it excludes.

5. **Rerun and judge each result.**
   - **Pass:** show that the check still catches the intended defect. Break the relevant step in an isolated scratch copy. If the model is separate, reflect the same change there and say so. Require the expected violation or failed obligation, not a build error. Remove the scratch change and confirm the original result returns.
   - **Counterexample:** replay the entire sequence against the real code, including the initial state and interleaving. Individually possible steps may be impossible together. Correct an impossible trace in the verification and rerun. For a feasible violation, report the steps and harm. Include a focused reproduction when practical without committing it to product code.
   - **Inconclusive:** a timeout, unknown result, proof gap, or unchecked rule does not establish a product bug or a pass. Resolve the cause or mark the affected check **blocked**. Keep sampled tests separate from formal results.

6. **Update the verify skill.** Record coverage, commands, versions, bounds, and assumptions. Follow the revised instructions once as the next agent would. Advance the sync commit only for a confirmed mapping and completed run on that revision. It records correspondence, not a passing verdict. Leave it unchanged for blocked checks or when uncommitted product changes affect the result.

## Report

For each check, give the outcome, revisions reviewed, rerun result, and remaining exclusions. Explain what changed in the verification and why. Cite evidence for a changed promise. Name the defect used to demonstrate detection. If a stale model passed before correction, explain why that pass did not apply.

Separate verification drift from product defects. For each bug, state the sequence and harm in plain words. Identify the introducing commit only when the evidence establishes it. Otherwise give the narrowest known range or say the origin is unknown.

Keep verification updates separate from any authorized product fix.
