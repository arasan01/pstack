---
name: how
description: "Use for understanding existing code, source-grounded system or feature sketches before planning a change, and placement or ownership questions. Map the current flow, state owners and change boundary. Use architect for the proposed design and why for motivation."
---

# How

Use the shared guidance in `skill:poteto-mode` within the accepted brief. Reading it does not start another workflow or select an agent or model.

Trace the existing code and explain how it works to a senior engineer. If the scope is ambiguous, state your interpretation and proceed. Start the investigation yourself and keep it read-only. Use native delegation only for independent parts the existing work does not cover, and only when native policy permits. Give each explorer a bounded question and the existing grounding. Combine the findings and their citations into one explanation.

For an assigned slice, reuse the parent's plan and valid grounding. Investigate only missing or invalidated relationships. Explain the entry point, flow, ownership, and any surprising behavior relevant to the question. Skip details the reader can get from one source file and avoid a tour of the repository.

## Pre-change system sketch

For a behavioral or structural change, present a sketch of the current system and its constraints before recommending or choosing an implementation approach. Do not wait until after the recommendation to show the diagram. The sketch is part of the existing investigation, not a separate workflow. A one-file change can affect a shared boundary. Set the scope by the behavior, not the file count.

1. Use the user's goal to set the feature's scope. Identify the entry point, the observable outcome, and the part of the feature under review. Include enough context to locate that part of the feature. Do not inventory the whole repository.
2. Trace what runs, who calls it, what it depends on, and who owns the data or state. Check other consumers of shared state or interfaces. Base each component and relationship on actual calls, data access, configuration, or documented external boundaries. Filenames alone are not evidence.
3. Draw one high-level diagram of the current system. Use Mermaid for branching flows, shared owners, or multiple consumers. Show the feature context and the part under review in the same view with labels or a subgraph. Mark neighboring responsibilities that must stay unchanged. Add a focused view only if one diagram cannot explain the relevant relationships. For a simple relationship across one boundary, a short text description is enough.
4. Cite the source locations readers need to verify the relationships. Separate confirmed facts, inferred links, and unknowns. Leave proposed components out of the current-system diagram. For a new system, show only confirmed requirements or external boundaries and mark what does not exist yet.
5. State what the sketch constrains. Explain where the change belongs, what existing mechanism it could reuse, which consumers and invariants it must preserve, and what still needs investigation. Flag any local approach that duplicates an owner, bypasses an interface, or moves responsibility across a boundary. Use these findings to inform the parent's decision or `skill:architect`. They do not authorize a redesign of adjacent systems.

Reuse the parent's valid sketch and grounding. Refresh only missing or invalidated relationships. For an assigned slice, do not redraw the whole system. Keep source access read-only. When the response format permits, show the sketch and constraints in a grounding update before proposing an approach. The parent can then continue authorized planning or implementation without waiting for approval and refer to the sketch in the final reply instead of redrawing it. If the format does not permit an update, include the relationships and constraints in the requested response or an explicitly authorized artifact. Do not create a diagram file, plan, log, or separate todo list by default.

Preserve the requested output format. If the format cannot carry a diagram, describe the relationships and constraints in the permitted fields. Do not add unrequested keys, files, or a second response. For a sketch-only request, stop at the sketch and constraints. For a planning request, you may continue to a plan, but do not implement it.
