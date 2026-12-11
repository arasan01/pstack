---
name: principle-outcome-oriented-execution
description: "Apply during planned rewrites and migrations with explicit phase boundaries. Converge on the target architecture; don't preserve smooth intermediate states with throwaway compatibility code."
hide: true
---

# Outcome-Oriented Execution

Use this principle for planned rewrites and migrations with explicit phase boundaries. Keeping every intermediate step fully stable often introduces temporary compatibility code that stays long after the migration. Work toward the target architecture and verify correctness at the points the plan specifies.

Follow these rules during the migration:

- Define what must work at each checkpoint and which consumers depend on it.
- Allow breakage only inside a planned, reversible unit. Name the affected paths and the check that must pass before delivery. For example, a local rename can temporarily break callers, but the change must include their migration before it lands.
- Keep checks that can catch meaningful failures in the areas you are changing.
- Require full static and runtime verification when the plan is complete.
