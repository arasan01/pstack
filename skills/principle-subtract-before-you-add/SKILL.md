---
name: principle-subtract-before-you-add
description: "Apply when sequencing an addition, refactor, or rewrite. Remove dead code, redundant validators, and stub references first, then build on the simpler base."
hide: true
---

# Subtract Before You Add

Remove complexity that the change makes obsolete. Start with independent removals. If a caller still needs the old path, migrate that caller and remove the path in the same change.

- Before adding a guard, check what the boundary already guarantees. Delete duplicate checks, not the only validation of untrusted data.
- Before expanding an interface, check whether the existing contract covers the required use.
- In prompts, remove repeated instructions and templates that do not affect a decision. Delete empty references rather than leaving stubs.
