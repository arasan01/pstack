---
name: principle-subtract-before-you-add
description: "Apply when sequencing an addition, refactor, or rewrite. Remove dead code, redundant validators, and stub references first, then build on the simpler base."
hide: true
---

# Subtract Before You Add

Remove unnecessary complexity before building on the existing design. Keep simplifying as you work. Leave the design simpler and more capable without expanding its interface.

- Finish removals before adding new code.
- Cut down to what you need before polishing it.
- Design for observed usage, not speculative edge cases.
- Do not add validators, parsers, or guards beyond what the spec demands.
- Remove redundant instructions and excessive templates from prompts.
- Delete a reference that adds no new information rather than leaving a stub.
