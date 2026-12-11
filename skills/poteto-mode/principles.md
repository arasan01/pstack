# Principles

Read each applicable general principle's leaf skill in full. Use `skill:principle-<title>` in kebab case unless an entry specifies a name. For interface work, `skill:human-interface-design` contains all the interface design principles.

**Core**

- **Laziness Protocol.** Refactoring, sizing a diff, or tempted to add abstractions, layers, or signal threading. Bias to deletion and the smallest change that solves the problem.
- **Foundational Thinking.** Before writing logic: core types and data structures, scaffold-vs-feature sequencing, what concurrent actors share.
- **Redesign from First Principles.** When a new requirement strains the design, compare the current boundary with one that accounts for it from the start.
- **Attack the Premise.** Two or more fixes that share one premise have failed the same gate. Write the premise down and test it directly before you write another fix that assumes it.
- **Subtract Before You Add.** Sequencing an addition, refactor, or rewrite. Remove dead weight first, then build on the simpler base.
- **Minimize Reader Load.** If the reader must reconstruct a decision across layers, expose the owner and reduce hidden state.
- **Outcome-Oriented Execution.** For migrations, define the target and when temporary compatibility measures can safely retire.
- **Experience First.** Compare the work users must do and the mistakes they can recover from, not just implementation effort.
- **Exhaust the Design Space.** When a consequential choice remains open, compare alternatives that would change the outcome.
- **Build the Lever.** For repeated or hard-to-verify work, look for an existing tool before building a reusable check or transformation.

**Architecture**

- **Model the Domain.** Writing stateful logic, or code that branches a lot or repeats a shape assumption across files. Encode the domain in a structure (state machine, typed model, table or registry, reducer, boundary, the right collection) instead of scattered conditionals.
- **Boundary Discipline.** Wiring validation, error handling, or framework adapters. Guards at system boundaries, trust internal types, keep business logic pure.
- **Type System Discipline.** Designing types or a signature in any typed language. Make illegal states unrepresentable, brand primitives, parse external data at boundaries.
- **Make Operations Idempotent.** Designing commands, lifecycle steps, or loops that run amid crashes and retries. Converge to the same end state.
- **Migrate Callers Then Delete Legacy APIs.** Cut over internal callers together. Check independently deployed consumers before retiring a contract.
- **Separate Before Serializing Shared State.** Concurrent actors might write the same file, branch, key, or object. Eliminate the sharing first.

**Verification**

- **Prove It Works.** After a task, before declaring done. Verify against the real artifact, not a proxy or "it compiles".
- **Fix Root Causes.** Debugging. Trace each symptom back to the first place the system went wrong and fix it there. A guard is a fix only when the state it handles is legitimate.
- **Sequence Work into Verifiable Units** (**principle-sequence-verifiable-units**). For sweeps, migrations, and stacked changes, identify which results can be checked independently and which depend on earlier work.
- **Test Behavior, Not Implementation** (**principle-test-behavior-not-implementation**). Writing, changing, or keeping a test. Identify a relevant defect and check that the complete test arrangement detects it. Assert the required result or effect, including absence and fixed values when the contract requires them.
- **Explain the Number** (**principle-explain-the-number**). Before you measure, and before you trust, report, or act on a number you measured (a speedup, a regression, a throughput, a latency, or an eval result). State what result would change a decision, find what limits it, and rule out that it measured something other than the work you think.

**Delegation**

- **Guard the Context Window.** Narrow large inputs to the relevant evidence. Keep source locations with summaries.
- **Never Block on the Human.** Proceed with reversible choices within the brief. Keep approval boundaries intact.

**Meta**

- **Encode Lessons in Structure.** You catch yourself writing the same instruction a second time. Encode it as a lint, metadata flag, runtime check, or script instead of more text.
