---
name: principle-minimize-reader-load
description: "Apply when reviewing or shaping code that's hard to trace. Count layers between question and answer, and hidden state in the reader's head; collapse one-caller wrappers and shrink mutable scope."
hide: true
---

# Minimize Reader Load

Reader load is the work a reader must do to understand code. Consider two costs separately: how many layers the reader must trace to answer a question, and how much hidden or mutable state the reader must track.

- Inline layers that only forward calls: wrappers with one caller, adapters with no second implementation, and pass-through methods.
- Prefer return values to mutations. Prefer locals to fields, fields to module state, and module state to globals. Derive values instead of keeping copies in sync.
- Name an invariant once at the boundary, not in every consumer.

Can a new reader answer "where does X come from?" and "what can change X?" in under 30 seconds? If not, remove layers or state.
