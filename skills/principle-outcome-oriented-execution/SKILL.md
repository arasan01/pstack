---
name: principle-outcome-oriented-execution
description: "Apply during planned rewrites and migrations with explicit phase boundaries. Converge on the target architecture; don't preserve smooth intermediate states with throwaway compatibility code."
hide: true
---

# Outcome-Oriented Execution

Use this principle for planned rewrites and migrations with explicit phase boundaries. Keeping every intermediate step fully stable often introduces temporary compatibility code that stays long after the migration. Work toward the target architecture and verify correctness at the points the plan specifies.

Follow these rules during the migration:

- Prioritize the correctness of the intended, verifiable end state over stability between phases.
- Allow intermediate breakage only when it is planned, scoped, and reversible. Declare where it is acceptable.
- Keep checks that can catch meaningful failures in the areas you are changing.
- Require full static and runtime verification when the plan is complete.
