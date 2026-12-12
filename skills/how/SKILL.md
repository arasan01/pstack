---
name: how
description: "Use for understanding existing code, source-grounded system or feature sketches before planning a change, and placement or ownership questions. Map the current flow, state owners and change boundary. Use architect for the proposed design and why for motivation."
---

# How

Explain the current system to an engineer who knows the field but not this code. Keep the investigation read-only. If the question is ambiguous, state your interpretation and proceed.

## Trace one outcome

1. Start where the user or caller initiates the operation. Follow it to the observable result. Skip unrelated modules.
2. Find who owns each decision or state change. If several callers share that state, check what each expects. Cite calls, reads, writes, or configuration rather than inferring ownership from filenames.
3. Explain the constraint that matters to the question. For example, if two views edit the same draft, show where the draft survives a view switch and which operation discards it.

Use the parent's trace when available. If an independent branch needs investigation, follow `skill:arasan01-mode` delegation rules. Give the explorer a specific question and combine the evidence into one explanation.

## Pre-change system sketch

Show what exists before proposing a change. For a single boundary, a sentence with a source location can suffice. For branching flows or shared state, draw one Mermaid diagram showing callers, the owner, and affected consumers. Mark what must stay unchanged.

Distinguish observations from inferences and unresolved questions. For a new system, show only known requirements and external boundaries. Keep proposed components out of the sketch.

State which existing mechanism the change can reuse and which behavior other callers rely on. Use `skill:why` for decision history and `skill:architect` for a proposed design.

Use the requested format. If a diagram will not fit, describe the relationships in the permitted fields. Do not create a separate file, plan, or approval step.
