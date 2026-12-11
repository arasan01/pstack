---
name: principle-guard-the-context-window
description: "Apply when large outputs, long files, repeated reads, or parallel work threaten to crowd out the facts needed for the next decision."
hide: true
---

# Guard the Context Window

Start with the question the output must answer. Narrow the read or aggregate the data before delegating. For a long failure log, keep the first failing operation, its inputs, and a reference to the full trace. Check for distinct failures before discarding repetitions.

If policy permits delegation and the material still will not fit, request findings with source locations and unresolved questions. Keep the original constraints and any conflicting evidence. Reopen the relevant source when a summary cannot settle a decision.
