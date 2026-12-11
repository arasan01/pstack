---
name: principle-foundational-thinking
description: "Apply before writing logic. Choose core types and data structures, identify who can change the data, and order work by actual dependencies."
hide: true
---

# Foundational Thinking

Define the core data and its owner before writing logic. Trace how callers read and update it. For example, a map keyed by user ID fits a membership lookup but would discard repeated visits in an event log.

Identify writes that can overlap. Isolate independent state. If writers must enforce one shared rule, follow `/skill:principle-separate-before-serializing-shared-state`.

Remove obsolete code that obstructs the change. Put shared prerequisites before their first consumer. Defer infrastructure that no planned step needs.
