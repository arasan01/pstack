---
name: create-formal-verification-skill
description: "Create a project-local check for an invariant that tests rarely exercise. Use for /skill:create-formal-verification-skill, requests to model-check a race or prove a property, or high-risk concurrency, retries, state machines, parsers, or unsafe code. Use /skill:maintain-formal-verification-skill for existing checks that may have drifted."
---

# Create a formal verification skill

Verify one property and give the next agent a project-local skill to repeat the check. If the request is only to explain an existing TLA+ model or Lean proof, use `/skill:statechart` without creating a skill.

## Choose the target from the code

Start with the area or bug the user named. Otherwise choose the promise whose failure would hurt users most and whose failure cases tests rarely reach. Find the promise in the public contract, tests, or code. Ask only about intent the evidence cannot resolve. Look for an existing check before creating another.

State the property and the harm in plain words. For example, two workers must never claim the same job. Duplicate claims can send two invoices. Identify every path that can grant or release a claim, including retries and expiry.

## Let the question choose the tool

Choose the least costly tool that answers the question and that the team can rerun. Explain the choice.

- For event order, start with a small TLA+ model regardless of the implementation language. If workers read and write in separate transactions, let another worker act between those steps.
- For memory safety, overflow, or data structure invariants, prefer a verifier that checks the implementation directly. If the promise covers all sizes, a bounded pass is insufficient. Use a proof assistant or an appropriate unbounded verifier.
- If no verifier supports the language, run generated inputs against the real code rather than a copy of the function. Record the seed, input range, and case count. Report sampled testing separately. The requested proof remains open.

## What makes it good

- Map each action, assumption, and proof obligation to files and functions a reviewer can open. Model a step as indivisible only when the code makes it indivisible.
- Check that the critical case is reachable. A uniqueness check with one worker cannot exclude a race between two workers. Record bounds, initial states, and any fairness or environment assumptions.
- Distinguish a completed search from a timeout, an unknown result, or an unproved obligation. A pass applies to the checked model or code under the recorded assumptions. A failed proof attempt alone does not establish a bug.
- Replay counterexamples against the implementation. Report a feasible violation in the code's terms. If a step is impossible, correct the mapping. Never weaken a property to obtain a pass. Edit product code only on request.

## Generate the verify skill

Follow the project's skill directory convention. Give `SKILL.md` a unique `name` and a `description` that identifies the area and when to rerun the check. Avoid a name collision with a product driver.

For each check, record the property, covered files and functions, assumptions, bounds, exclusions, and sync commit. The sync commit identifies the product revision you confirmed the check describes. Do not attribute uncommitted behavior to a commit. If no revision matches, record the difference and leave the sync commit unset until confirmed.

Give one short rerun command with its working directory, tool version, and prerequisites. Explain how to distinguish an intended change in the promise, a stale model, and a product defect. Advance the sync commit only after confirming the mapping and rerunning the check at that revision.

For TLA+, name the project spec and config. Direct the next agent to `/skill:statechart` for every result. Do not copy its commands, options, or installation paths into the generated skill or scripts. A successful check can produce a report without a full chart.

## Prove it before you hand off

1. Follow the generated skill on the unchanged target. Save the result.
2. In an isolated scratch copy, introduce a real defect for each property, such as removing the atomic claim. For a separate model, follow the skill's mapping instructions to reflect the same change. A standalone model cannot detect an edit to code it never reads.
3. Require the predicted violation or failed proof obligation. A build error does not count. If the check misses the defect, fix the check or its instructions, not the defect you chose.
4. Remove the scratch change and rerun. Confirm that the original result returns, including any existing findings. Until the procedure runs and detects the intended break, the skill is a draft.

## Hand off

Give the property, tool choice, rerun instructions, result, and limits. Describe any counterexample as steps a developer can follow. Distinguish what the checker detected from what you reproduced in the product. Suggest a second target only if you found a close one. Use `/skill:maintain-formal-verification-skill` after changes that bypassed the check.
