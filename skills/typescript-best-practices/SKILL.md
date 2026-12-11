---
name: typescript-best-practices
description: TypeScript best practices. Use when reading or editing any .ts or .tsx file.
paths: ["**/*.ts", "**/*.tsx"]
---

# TypeScript best practices

Apply `skill:principle-type-system-discipline` first. Read the affected package's TypeScript version, `tsconfig` settings, and existing public types before choosing syntax. For a read-only review, explain the effect on callers without rewriting code.

| Rule | Summary |
|------|---------|
| Discriminated unions | Give variants a shared literal discriminant, usually `kind`. Reuse an existing tag rather than adding another. Put required data on the variant that owns it. A ready result needs a value, while a pending result has none. |
| Branded types | Brand primitives with `& { readonly __brand: "X" }` so you cannot mix them up. Validate once at the boundary. Use a type guard that verifies the brand (`input is AgentId`), never `as`. |
| Constructive modeling | Use `[T, ...T[]]` for nonempty input and `[T, T][]` for pairs. A range needs a valid start and a finite, nonnegative duration. A plain `number` permits negative values and `NaN`. Validate that constraint before construction. |
| Simplest total type | Keep `T[]` if empty input is valid. For a lookup that can miss, return `T` or `undefined`. Require `readonly [T, ...T[]]` when callers must supply a first element. That guarantees index `0`, not an arbitrary numeric index. |
| `unknown` over `any` | External data is `unknown`. |
| Schemas before guards | Before hand-writing a property-by-property type guard, use the repository's runtime schema library and infer the type from the schema, such as `z.infer`. |
| No `as` casts | Prefer narrowing. Only assert a type after validation when the compiler cannot express the established fact. `as const` preserves literal information. It does not validate incoming data. |
| Narrowing hierarchy | Discriminant switch > `in` operator > `typeof`/`instanceof` > user-defined type guard > `as`. |
| Type guards | Name guards `isX` or `hasX`. Check both branches. Do not declare `isPositive(x): x is number` for a mixed input. Negative numbers also reach the false branch. Return a boolean for a filter that proves only one direction. |
| Exhaustiveness | Inline `const _exhaustive: never = x;` in default branches so the compiler reports an error when you add a variant. |
| `satisfies` over `as` | Use `satisfies` to check assignability without replacing the expression's type with the target. Context can still widen a property to `string`. Use `as const satisfies` when literal values and readonly fields are required and compatible. |
| Boundary validation | Follow `skill:principle-boundary-discipline`. Parse external data into a named domain type once. Keep `Record<string, unknown>` at the boundary. Trust the parsed type inside. |
| Schema-derived types | Derive types from the schema or generated declaration that owns the contract. Use `Pick`, `Omit`, `Parameters`, `ReturnType`, `Awaited`, or `typeof` when the derived type should change with its source. |
| Object args | Pass an object instead of positional arguments so the caller can name each argument. Skip this on hot paths such as per-frame rendering, tokenizers, and parsers. |
| Real tests | Do not mock what you can run. Prefer the framework's real test primitives with leak and disposable checks. Verify the UI in a running build. Mock only what you cannot run locally. |
| Structured telemetry | Prefer structured logger diagnostics with enough context to investigate using an ID. Do not ship `console.log`. |

For an edit, use the package's type-check command and relevant consumer checks within the brief. Passing individual file names to `tsc` can bypass the project's configuration. For a parser change, check both valid and malformed input at the changed boundary. Compilation alone does not test runtime validation.

See [TypeScript patterns](references/patterns.md) for examples. Apply the project's compiler settings to the examples, especially `noUncheckedIndexedAccess`.
