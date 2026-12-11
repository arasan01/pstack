---
name: sharpen
description: "Rewrite a prompt to demand better evidence and a clearer success criterion without adding scope. Use for /skill:sharpen."
---

Preserve the original goal, audience, constraints, output format, and stopping point. Improve the prompt, not the underlying artifact. A request to investigate stays read-only. A request to draft does not authorize publication.

Add only details that change how the agent would do or judge the work:

- The substantive work the original prompt leaves out.
- The primary evidence to inspect instead of a summary.
- The specific method or tool that can resolve the question.
- An independent observation that would show whether the result is right.

Name tools and inputs only when they are available or required. If the scope permits an experiment, ask for the smallest prototype that distinguishes the options and a recommendation based on the result. Leave product and preference choices to the user.

For example, sharpen "Review retry handling" to "Trace a timeout after the server accepts a write. Can a retry apply it twice? Cite the code that decides the outcome." Do not add a request to implement deduplication.

Return only the rewritten prompt. Do not answer it, explain the rewrite, or add a preamble.
