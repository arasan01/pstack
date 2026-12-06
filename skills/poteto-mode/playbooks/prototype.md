### Prototype

**You own the design decision, not the code. The prototype is a throwaway instrument. The real build follows Feature.**

**Runnable UI preview.** Use [`skill:interface-design-workflow-design`](../../interface-design-workflow-design/SKILL.md). Add missing checkpoints to the existing `todo` list. For a preview in the first reply, design and build the preview without waiting for approval. Use [`skill:interface-design-workflow-review-preview`](../../interface-design-workflow-review-preview/SKILL.md) to verify and share it. Stop before production edits.

**Other prototypes.** Use the lightest implementation that can settle the question. An experiment about timing or behavior does not need production polish. For a UI direction, the rendered hierarchy and appearance are part of the result, not optional polish.

1. Scope the decision the prototype exists to make: which layout, which interaction, which density, or for an empirical fork which behavior, timing, or approach. No decision means no prototype. Route to Feature.
2. Gather additional references when the design space is open. Search for prior art, summarize a moodboard of themes, palettes, and layouts, let the user pick directions before building. Skip the moodboard when the direction is set, not the Studio reference for a new visual design.
3. Build in an isolated scratch directory, separate from production source. Use the lightest setup that can answer the actual question: HTML for a browser decision, a native preview or simulator for native UI, a runnable command for CLI behavior, a local service for request effects, or a public-API consumer for a library. Reuse a required framework when the hypothesis depends on it. Skip production polish, unrelated abstractions, and a test suite that does not help the decision.
4. When comparing alternatives, build them behind one switcher (buttons or a keypress), each variant labeled. This is the **exhaust-the-design-space** principle skill made cheap.
5. Verify on the matching surface. For a visual decision, screenshot each variant via the driver skill and drive the interaction. For a behavioral or timing decision, observe the thing you are deciding by logging the timing, printing the output, or watching the render. The observation is the test here, not an assertion.
6. Present alternatives, tradeoffs, and a recommendation. The output is the decision plus the throwaway artifact, not shippable code. Hand the chosen direction to **Feature** (or `architect` for the shape) for the real build.

**Reply:** the variants explored, the evidence (screenshots for a visual decision, the observed output or timing for a behavioral one), tradeoffs, your recommendation, and the scratch path. Say plainly that the prototype is throwaway.
