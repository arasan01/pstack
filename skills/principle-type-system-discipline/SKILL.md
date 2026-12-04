---
name: principle-type-system-discipline
description: "Apply when designing types, reviewing a function signature, or writing code in any statically-typed language. Make illegal states unrepresentable, brand semantic primitives, parse external data at boundaries, exhaust variants, derive from authoritative schemas."
hide: true
---

# Type System Discipline

Make the compiler reject impossible states, mismatched primitives, and unhandled variants.

- **Brand semantic primitives.** If two arguments share a primitive type but mean different things, give each its own type. Validate once at creation.
- **External data is untyped until parsed.** At the boundary, pass JSON, RPC payloads, CLI args, config, environment variables, and database rows to a parse function that returns the typed model.
- **Derive types from authoritative schemas.** If a schema file defines the shape, derive the type from that file instead of defining a separate type by hand.

For TypeScript syntax, see the **typescript-best-practices** skill.
