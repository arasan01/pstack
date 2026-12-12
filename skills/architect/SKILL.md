---
name: architect
description: "Design the caller interface, state ownership, types, and module boundaries for a proposed change. Use for skill:architect or an unsettled structural decision. Use how for the current system."
---

# Architect

Use the shared guidance in `skill:arasan01-mode` within the accepted brief. Reading it does not start another workflow or select an agent or model.

## Ground and sketch

Before writing code, trace the systems the change affects with `skill:how`. Reuse the parent's valid account of the current system. Refresh only missing or invalidated relationships. Separate observed behavior and constraints from the proposed design. If ownership or layering changes and the original rationale is missing, find it with `skill:why`.

Start with what callers need to do. Show representative usage, including what the caller gets back on success and on a consequential failure. For an open decision, compare structurally different options, including keeping the current boundary when viable. For example, compare a draft owned by each view with one owned by the document by tracing what happens when a second view closes. Renaming an interface does not create a second design.

For a large or contested choice, use `skill:arena` when native policy permits. Give candidates the same requirements and current-state evidence. If a constraint already determines the design, explain it instead of inventing an alternative.

Reject any design that splits state ownership, makes callers coordinate internal steps, or gives callers two ways to do the same task. Prefer one owner per piece of state, one way to perform each operation, and the smallest interface that keeps policy and representation private. Derive duplicate values from their source instead of keeping copies in sync. Delete layers that pass calls through without taking on a responsibility.

## Return the requested design

Keep the sketch as small as the change allows. Show caller usage, the chosen types and boundaries, and the behavior the design guarantees. Briefly explain why you chose the design and rejected the alternatives. Use a module map if the design crosses module boundaries. Use an existing design artifact if one is already authorized.

When delegating, use the host’s native delegation policy. Give each candidate the accepted brief and valid grounding. If the assignment calls for files, give each candidate its own artifact destination. Candidates stop at their assigned artifact. If asked only for an explanation, return it without creating a design file. Do not start another architect workflow, arena, or todo list inside an assigned slice.

## Follow the stopping boundary

- **Design or plan only.** Return the requested artifact. Do not implement it or open a PR.
- **Approval required by the brief or workflow.** Present the decision and wait. For a new UI direction, use the working preview from `skill:human-interface-design`. A code sketch cannot substitute for visual approval.
- **Implementation authorized without a checkpoint.** Proceed with the chosen design.

A design comparison does not replace a required independent correctness review.

Follow the chosen sketch when you implement the design. Before handing off or closing a unit, record any accepted deviations in the existing sketch and rationale. Update the affected caller usage, outcome, or ownership, and cite who or what accepted the change. Keep unresolved disagreements visible. If workarounds recur or callers repeatedly bypass the interface, revisit the affected part of the current system and redesign the interface rather than patching the same problem again.
