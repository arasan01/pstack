---
name: architect
description: "Sketch types, signatures, and module structure before code, then stay in the loop while implementation fills in. Use for /architect, 'architect this', 'design this', or non-trivial work where jumping to code would lock in the wrong shape."
---

# Architect

Use the shared guidance in `skill:poteto-mode` within the accepted brief. Reading it does not start another workflow or select an agent or model.

## Ground and sketch

Before writing code, trace the systems the change affects with `skill:how`. Reuse the parent's valid account of the current system. Refresh only missing or invalidated relationships. Separate observed behavior and constraints from the proposed design. If ownership or layering changes and the original rationale is missing, find it with `skill:why`.

Start with what callers need to do. Show representative usage, including what the caller gets back. Then sketch two structurally different designs. Compare their data structures, types, signatures, and module boundaries. Variations within one structure do not count. For a large or contested design, use `skill:arena` with the same grounding instead of sketching alone. If the candidates agree on one design, compare it with a structurally different design before choosing.

Reject any design that splits state ownership, makes callers coordinate internal steps, or gives callers two ways to do the same task. Prefer one owner per piece of state, one way to perform each operation, and the smallest interface that keeps policy and representation private. Derive duplicate values from their source instead of keeping copies in sync. Delete layers that pass calls through without taking on a responsibility.

## Return the requested design

Keep the sketch as small as the change allows. Show caller usage, the chosen types and boundaries, and the behavior the design guarantees. Briefly explain why you chose the design and rejected the alternatives. Use a module map if the design crosses module boundaries. Use an existing design artifact if one is already authorized.

When delegating, use native `task` policy. Give each candidate the accepted brief and valid grounding. If the assignment calls for files, give each candidate its own artifact destination. Candidates stop at their assigned artifact. If asked only for an explanation, return it without creating a design file. Do not start another architect workflow, arena, or todo list inside an assigned slice.

## Follow the stopping boundary

For a design-only or planning-only request, stop at the requested artifact or plan. Do not implement it or open a PR. If implementation is authorized, proceed without an extra approval step unless the caller explicitly asks for one. At that checkpoint, present the combined sketch and wait for sign-off. A design comparison does not replace an independent correctness review that the enclosing workflow requires.

Follow the chosen sketch when you implement the design. Before handing off or closing a unit, record any accepted deviations in the existing sketch and rationale. Update the affected caller usage, outcome, or ownership, and cite who or what accepted the change. Keep unresolved disagreements visible. If workarounds recur or callers repeatedly bypass the interface, revisit the affected part of the current system and redesign the interface rather than patching the same problem again.
