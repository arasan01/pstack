---
name: principle-minimize-reader-load
description: "Apply when code is hard to trace. Remove indirection that hides where a value comes from and narrow the scope of mutable state."
hide: true
---

# Minimize Reader Load

Reader load is the work a reader must do to understand code. Consider two costs separately: how many layers the reader must trace to answer a question, and how much hidden or mutable state the reader must track.

- Inline wrappers that only forward calls. Keep a single-use adapter if it translates errors, controls resource lifetime, or isolates a framework dependency.
- Prefer return values to mutations. Prefer locals to fields, fields to module state, and module state to globals. Derive values instead of keeping copies in sync.
- Name an invariant once at the boundary, not in every consumer.

Trace one value through the proposed change. If removing a layer forces each caller to understand more state, keep the layer.
