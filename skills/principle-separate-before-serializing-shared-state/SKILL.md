---
name: principle-separate-before-serializing-shared-state
description: "Apply when concurrent actors might write to the same file, branch, key, or state object. Eliminate the sharing first; serialize structurally only when one shared writer is a real invariant."
hide: true
---

# Separate Before Serializing Shared State

If concurrent actors might write to the same file, branch, key, or object, ask whether they need one shared object or publish independent facts. By default, give each actor its own file, key, branch, or state directory. Merge the results only where readers consume the state. Two workers that write to separate fields in one `state.json` still mutate shared state.

Serialize access only if the design requires one shared write target. Enforce serialization with a lockfile, a single writer, sequential phases, or compare-and-swap. Instructions do not enforce concurrency control. If you think you need a lock, first check whether the writers can use separate targets.
