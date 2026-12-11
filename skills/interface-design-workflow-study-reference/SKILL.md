---
name: interface-design-workflow-study-reference
description: "Study a design reference before sketching or implementation. Operate a comparable worked example, read its source, and use the parts of its design that fit the new task. Research live products without changing them."
hide: true
---

# Study a design reference

Finish the study before sketching or starting implementation. A reference study does not authorize a redesign.

## Operate a worked example

1. Pick a runnable example from the [catalog by task](../human-interface-design/designbook/catalog.md#choose-a-studio-example-for-a-visual-reference). Match the action, target, evidence, and input. Choose by how the task works, not by industry or a familiar app name. If an example matches only one design decision, use it for that decision rather than for the whole screen.
2. Open the example at a relevant size. Perform the action through its UI. Note the starting state, result, and what the action leaves unchanged. Capture the screen that shows why the arrangement works.
3. Read the implementation. Follow the input through the state change to the visible result. Locate the markup or render function that emits the selected work area, and read the styles that are active in that state and at that width.
4. Change one fact that affects the decision. Check whether the cue, available action, or result changes as expected. Describe where the pattern would fail. Use the [worked rehearsal example](../human-interface-design/foundations/principles.md#derive-a-workspace-from-a-rehearsal-move) as a model for this reasoning.

If the central operation is missing, follow the [reference selection steps](../human-interface-design/design.md#1-choose-a-working-example-for-the-task). Use a screenshot only for visible details. In a study-only request, report the missing evidence without building the missing operation.

## Research a named product

Use public documentation, demonstrations, and read-only views. Match the task, content, and state. Look at how users find an action, see its result, and recover. Distinguish what you observed, what the documentation says, and what you could not verify. Do not place holds, make bookings, submit transactions, or otherwise change live state.

Cite the product, platform, version when known, and the source for each decision that depends on it. A manual can establish a documented shortcut. A still image cannot establish what receives focus after Undo. If sources disagree, check whether platform, release, or state explains the difference. Leave it unresolved if you cannot tell.

For a themed example, compare current leading products on the same operation. Prefer the one that exposes the relevant evidence and supports recovery. Popularity alone does not make a design worth copying. For visual parity, compare equivalent states in the named product, not a substitute.

## Hand off the study

For research only, return the findings, sources, and available local captures. Stop without creating a preview, review page, or specification.

For a build, return to [Learn what transfers](../human-interface-design/design.md#learn-what-transfers). Pass the entry point, action, source location, deciding evidence, and limits to the implementer. Put the study in the [HTML review](../interface-design-workflow-review-preview/references/review-entry.md) when the task includes one. Reuse a verified study unless the target, version, or behavior changed.
