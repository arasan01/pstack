---
name: principle-boundary-discipline
description: "Apply when wiring validation, error handling, or framework adapters. Concentrate guards at system boundaries (CLI, config, network, external APIs); trust internal types and keep business logic in pure functions."
hide: true
---

# Boundary Discipline

Validate data, narrow types, and handle errors where data crosses a system boundary, such as CLI args, config files, external APIs, or the network. Parse raw data into domain types there. Keep transport and framework types out of public interfaces. Inside the boundary, trust the types. Do not revalidate or add redundant nil checks. Put business logic in pure functions with no framework dependencies. Keep the code that calls those functions thin.

Is the data crossing a boundary now? If not, the validation is redundant. Can the calling code delegate the logic to a pure function? If so, extract the function.
