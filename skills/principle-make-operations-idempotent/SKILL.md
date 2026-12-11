---
name: principle-make-operations-idempotent
description: "Apply when designing commands, lifecycle steps, or processing loops that run amid crashes, restarts, and retries. Converge to the same end state regardless of partial prior runs."
hide: true
---

# Make Operations Idempotent

Make retries of the same request converge on one result. Distinguish a retry from a new request with identical input.

Derive each step from the state that exists, not from what the previous run meant to do. Read the current state, compare it to the goal, and apply only the difference.

Recover abandoned work only when ownership or lease state shows it is safe. A leftover lock can belong to a live worker. For atomic file replacement, write a temporary file in the destination directory and rename it into place.

Check each interruption point, especially after an external effect but before recording success. If a payment times out, reuse the provider's idempotency key or reconcile against its records. If neither is possible, report the unknown outcome instead of charging again.
