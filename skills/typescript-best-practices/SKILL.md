---
name: typescript-best-practices
description: TypeScript best practices. Use when reading or editing any .ts or .tsx file.
paths: ["**/*.ts", "**/*.tsx"]
---

# TypeScript best practices

Apply the **type-system-discipline** principle skill first.

| Rule | Summary |
|------|---------|
| Discriminated unions | Give each variant a literal `kind` discriminant so the type cannot represent impossible states. Do not group variants into one type with optional fields. |
| Branded types | Brand primitives with `& { readonly __brand: "X" }` so you cannot mix them up. Validate once at the boundary. Use a type guard that verifies the brand (`input is AgentId`), never `as`. |
| Constructive modeling | Define the type so you cannot construct an illegal value. Use `[T, ...T[]]` for a non-empty array, `[T, T][]` for even length, or `start` plus `duration` for a range. Represent the constraint in the type rather than relying on a runtime guard or unavailable refinement types. |
| Simplest total type | Keep `T[]` while every operation on it stays total. Use `NonEmpty<T>` only if `T[]` requires `!`, a cast, or a throw for a "should never happen" case. |
| `unknown` over `any` | External data is `unknown`. |
| Schemas before guards | Before hand-writing a property-by-property type guard, use the repository's runtime schema library and infer the type from the schema, such as `z.infer`. |
| No `as` casts | An unchecked `as` cast can hide a runtime error. Cast only after validation. |
| Narrowing hierarchy | Discriminant switch > `in` operator > `typeof`/`instanceof` > user-defined type guard > `as`. |
| Type guards | Verify the claim the guard makes. A guard that accepts invalid data is worse than `as` because callers trust the check. Name guards `isX` or `hasX`. |
| Exhaustiveness | Inline `const _exhaustive: never = x;` in default branches so the compiler reports an error when you add a variant. |
| `satisfies` over `as` | Use `satisfies` to check the value without widening literal types. |
| Boundary validation | Parse incoming data at the boundary into a named domain type. Do not carry `Record<string, unknown>` or its equivalents past that parse. Trust types inside the boundary. See the **boundary-discipline** principle skill. |
| Schema-derived types | Try `Pick`, `Omit`, `Parameters`, `ReturnType`, `Awaited`, or `typeof` before declaring a new interface. |
| Object args | Pass an object instead of positional arguments so the caller can name each argument. Skip this on hot paths such as per-frame rendering, tokenizers, and parsers. |
| Real tests | Do not mock what you can run. Prefer the framework's real test primitives with leak and disposable checks. Verify the UI in a running build. Mock only what you cannot run locally. |
| Structured telemetry | Prefer structured logger diagnostics with enough context to investigate using an ID. Do not ship `console.log`. |

Examples: `references/patterns.md`.
