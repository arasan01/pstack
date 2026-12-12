# Pick a skill

Recommend the narrowest skill that fits. For a broader task, use `skill:arasan01-mode`. Read the selected skill before recommending it. For a skill not listed here, check its description.

| Goal | Start here |
| --- | --- |
| Use Dexter for a drag, slider, or canvas gesture | [`skill:dexter-assist`](../dexter-assist/SKILL.md) |
| Check what the agent understood | `skill:in-your-own-words` |
| Improve a prompt without doing the work | `skill:sharpen` |
| Learn the field's terms and rewrite a description | `skill:reframe` |
| Trace current code, explain a decision, or teach both together | `skill:how`, `skill:why`, or `skill:teach` |
| Resume a topic across sessions | `skill:recall` |
| Catch up on this chat in text or a subtitled video (narrated in Japanese) | `skill:ketchup` or `skill:ketchup-video` |
| Script, storyboard, or render a product introduction or release demo | [`skill:launch-video`](../launch-video/SKILL.md) |
| Compare designs before implementation | `skill:architect` |
| Design, implement, or review an interface | [Choose an interface workflow](#choose-an-interface-workflow) |
| Choose and integrate solutions to the same task | `skill:arena` |
| Divide work into independent assignments or run a race | `skill:swarm` |
| Draft a PR description, guide reviewers, or clean up commits | `skill:make-pr-easy-to-review` |
| Read review threads without changing the PR | `skill:get-pr-comments` |
| Repair a failing check or resolve a merge conflict | `skill:fix-ci` or `skill:fix-merge-conflicts` |
| Maintain a single PR outside arasan01-mode | `skill:babysit` |
| Summarize authored commits over a period | `skill:what-did-i-get-done` |
| Challenge a diff with several reviewers | `skill:interrogate` |
| Check what could break outside the diff | `skill:blast-radius` |
| Audit structure and maintainability | `skill:nuclear-code-quality-review` |
| Fix a bug with a failing test first | `skill:tdd` |
| Work on TypeScript | `skill:typescript-best-practices` |
| Review comments in source code | `skill:no-comments` |
| Edit prose, clean a diff, or edit Japanese | `skill:unslop` for prose, `skill:deslop` for code or Japanese |
| Write docs, PR descriptions, or commit messages | `skill:technical-writing` |
| Restate the last answer in plain language | `skill:bro` |
| Build or update a project driver and feature map | `skill:create-verification-skill` or `skill:maintain-verification-skill` |
| Prove an invariant or check whether a proof still matches the code | `skill:create-formal-verification-skill` or `skill:maintain-formal-verification-skill` |
| Diagram a TLA+ violation path or a Lean 4 proof | `skill:statechart` |
| Check a performance claim | `skill:benchmark-checklist` |
| Design a workflow when no playbook fits | `skill:figure-it-out` |
| Keep a decision log | `skill:show-me-your-work` |
| Learn from a session and propose personal skill edits | `skill:better-days` |
| Prevent a recurring mistake | [`skill:correct`](../correct/SKILL.md) |
| Audit existing instructions and measure which ones to keep | [`skill:no-prose`](../no-prose/SKILL.md) |

### Choose an interface workflow

Start focused UI requests with [`skill:human-interface-design`](../human-interface-design/SKILL.md). Read the matching workflow and adapt an [interface prompt](references/recipes.md#設計と計画). Name the operation and what must stay unchanged.

For a new direction, study the working example and try a case that changes the decision. Share a local preview with its own `DESIGN.md` before production edits. For a fix within the approved design, use the existing screen and verify the affected action. A review returns findings only. A specification check does not verify an entire app. A full-app example covers the agreed journey without changing live services.
