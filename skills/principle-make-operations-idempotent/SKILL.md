---
name: principle-make-operations-idempotent
description: "Apply when designing commands, lifecycle steps, or processing loops that run amid crashes, restarts, and retries. Converge to the same end state regardless of partial prior runs."
hide: true
---

# Make Operations Idempotent

Design every state-changing operation to reach the same correct state, no matter how many times it runs or where the previous run stopped.

Derive each step from the state that exists, not from what the previous run meant to do. Read the current state, compare it to the goal, and apply only the difference.

The next run must be able to recognize any leftover lock, temporary file, half-written record, or claimed job as stale, regardless of where the previous run stopped. For an atomic file replacement, write to a temporary path and rename it into place.

Ask what happens if the operation runs twice. Consider every point where the previous run could have crashed. If the outcome depends on what the previous run left behind, add a reconciliation step.
