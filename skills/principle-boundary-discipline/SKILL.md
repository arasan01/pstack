---
name: principle-boundary-discipline
description: "Apply when wiring validation, error handling, or framework adapters. Concentrate guards at system boundaries (CLI, config, network, external APIs); trust internal types and keep business logic in pure functions."
hide: true
---

# Boundary Discipline

Parse raw input into domain types at the boundary. Map domain errors to exit codes or HTTP responses there. Keep framework types out of the domain API and business rules in pure functions.

Trust the guarantees the parser established. Do not repeat a nil check for a required field. Enforce rules that depend on current state where that state can change. For example, parse a positive withdrawal amount once, but check the available balance in the transaction that debits the account.
