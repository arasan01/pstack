---
name: principle-type-system-discipline
description: "Apply when designing types or reviewing signatures in a statically typed language. Prevent invalid states and swapped arguments, parse external data at boundaries, and handle variants exhaustively."
hide: true
---

# Type System Discipline

Make the compiler reject impossible states, mismatched primitives, and unhandled variants.

- If swapping two values would be a valid call with the wrong meaning, use distinct types. For example, a `UserId` must not pass as an `OrderId`. Validate each value when constructing it.
- Parse untrusted data at the boundary. Reuse a decoder that already enforces the contract. A type assertion alone does not validate input.
- Derive types from the authoritative schema instead of copying it by hand.
- For a closed set of variants, make a missing case a compile error. If an external protocol can add variants, handle unknown values explicitly at the boundary.

For TypeScript syntax, see `/skill:typescript-best-practices`.
