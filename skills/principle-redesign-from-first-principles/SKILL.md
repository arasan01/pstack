---
name: principle-redesign-from-first-principles
description: "Apply when integrating a new requirement into an existing design."
hide: true
---

# Redesign From First Principles

Treat the new requirement as part of the original design instead of adding it as an exception to the current design.

Trace the affected files and identify the assumption the requirement changes. Sketch what you would build if the requirement had always applied. Compare that design with the current one before deciding what to replace.

For example, a new export format may need only another encoder. If every caller assumes exports are text, a binary format changes the shared contract. Update that contract rather than adding a special case in every caller.

Keep parts that still fit. Plan the whole change before delivering it in increments. Update affected types, callers, documentation, examples, and rationale together.
