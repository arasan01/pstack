---
name: principle-foundational-thinking
description: "Apply before writing logic: choosing core types and data structures, sequencing scaffold-vs-feature work, asking what concurrent actors share. Get the data structures right so downstream code becomes obvious."
hide: true
---

# Foundational Thinking

Define core types before writing logic. Trace every access pattern and choose data structures that fit the most common paths. Deduplicate the structure, not every line.

Before sharing state between actors, ask what happens if another actor modifies that state at the same time. If the answer is anything other than "nothing", isolate the state.

Remove dead code first. Then set up what every later phase needs, such as CI, tests, and shared types. Keep commits small and single-purpose.
