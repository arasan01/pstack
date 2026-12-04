---
name: principle-model-the-domain
description: "Apply when writing stateful logic, or when code branches a lot or repeats a shape assumption across files."
hide: true
---

# Model the Domain

Use a data structure to encode domain rules instead of repeating the rules in conditionals. Choose a structure that makes invalid states unrepresentable and removes branches.

Consider these alternatives:

- Use a state machine instead of scattered booleans or phase checks.
- Use a typed model instead of loose parameters.
- Use a map, registry, or discriminated union instead of branches spread across files.
- Use a reducer instead of ad hoc mutations.
- Use an index, queue, or normalized collection when the access pattern calls for one.

Keep the existing code if its structure is clear, local, and unlikely to grow. Question any abstraction that adds indirection without removing branches or invalid states.

Revisit the model if a feature adds another branch to an if/else chain or introduces a second boolean that must stay in sync with the first.
