### Autonomous run

**You own the exit condition. Define done, then drive to it without stopping.**

1. State the exit condition as a checkable predicate before the first iteration (tests green, repro fixed, all N PRs merged, pixel-diff zero).
2. Use native background-process tools, event watchers, and any exposed scheduler. Do not invent `/loop`, a wakeup tool, or a timer that takes agent turns. An event watcher can deliver CI, merge, or ref changes; recurring autonomous turns require actual scheduler support. State that limitation when unavailable. Subagent delegation follows native agent policy.
3. Each iteration tests one hypothesis against the exit condition. Keep verified progress. Undo only your unsuccessful changes. Commit only when the brief authorizes commits.
   Use `skill:principle-sequence-verifiable-units` to group related edits and their checks.
4. Fix blockers within scope, such as a broken verifier. Follow [Autonomy](../SKILL.md#autonomy) for alternatives, approvals, and unresolved dependencies. Return to the exit condition after each repair.
5. Log each iteration through `skill:show-me-your-work`. If asked to stop, stop active work first. For a requested handoff, follow [Resume storage](../references/resume-storage.md) within the authorized storage and sharing limits.
6. Stop when the predicate is met. A plateau is not a stop, so keep going and pivot your approach to push past it. Surface a genuine dead end rather than spinning, and never relax the predicate to declare victory.

**Reply:** the exit condition, iterations run, what landed, what was discarded, final predicate state.
