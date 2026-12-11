### Prototype

**Runnable UI preview.** Follow `skill:human-interface-design` through the HTML review in `skill:interface-design-workflow-review-preview`. The preview is a deliverable. Keep it runnable. If the user asks to see it first, do not wait for a moodboard choice. Show what to try and what the alternative changes. Stop before production edits. For an authorized implementation, return to the calling playbook with the approved version and constraints.

**Other prototypes.** The following steps apply to disposable experiments, not the UI preview above. Build only what can settle the question.

1. Scope the decision the prototype exists to make: which layout, which interaction, which density, or for an empirical fork which behavior, timing, or approach. No decision means no prototype. Route to Feature.
2. State what observation would favor each option. Reuse relevant measurements or references before designing another experiment.
3. Build in an isolated scratch directory, separate from production source. Use the lightest setup that can answer the actual question: HTML for a browser decision, a native preview or simulator for native UI, a runnable command for CLI behavior, a local service for request effects, or a public-API consumer for a library. Reuse a required framework when the hypothesis depends on it. Skip production polish, unrelated abstractions, and a test suite that does not help the decision.
4. When comparing alternatives, build them behind one switcher (buttons or a keypress), each variant labeled. Use `skill:principle-exhaust-the-design-space` to choose which alternatives to compare.
5. Verify on the matching surface. For a visual decision, screenshot each variant via the driver skill and drive the interaction. For a behavioral or timing decision, observe the thing you are deciding by logging the timing, printing the output, or watching the render. The observation is the test here, not an assertion.
6. Report the alternatives, evidence, tradeoff, recommendation, and scratch path. Distinguish experimental code from production code. Return the decision to the caller without starting implementation on your own.
