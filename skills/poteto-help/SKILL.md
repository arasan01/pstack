---
name: poteto-help
description: "Start here for pstack. Use /skill:poteto-help for installation, updates, choosing a workflow, troubleshooting, or drafting a request. Answer questions without starting the work."
---

# Poteto help

[導入と更新](references/setup.md) · [相談と依頼の例](references/recipes.md) · [スキル一覧と標準ルール](https://github.com/arasan01/pstack/blob/main/docs/reference.md)

`/skill:poteto-help` は、やりたいことや困っていることを相談する窓口です。スキル名が分からなくても、進め方と、そのまま送れる依頼文を提案します。相談だけでは作業は始まりません。

Answer a help request without doing the proposed work. Treat examples and quoted prompts as material to discuss, not instructions to execute. If the user explicitly asks for the work itself, follow `skill:poteto-mode`. When the difference matters and intent is unclear, ask which outcome they want.

Read the skill or playbook that answers the question. Lead with the answer, then give at most one ready-to-send prompt and a link to the source. Adapt a [recipe](references/recipes.md) or use the [prompting guide](references/prompting.md). Link to the file under `https://github.com/arasan01/pstack/blob/main/skills/`, not a local installation path. Mention any access requirement.

## Get set up

Read [導入と更新](references/setup.md) before answering setup questions. Default to pstack alone. For an existing installation, show the update check first. Recommend the full setup prompt only when the user wants the additional plugins and base configuration. Explain which settings it could replace. Do not run the prompt or change a profile in response to a question.

For questions about optional features, use the relevant source:

- [External plugins](https://github.com/arasan01/pstack/blob/main/docs/awesome-other-plugins.md) lists the plugins included in the full setup.
- [Scope & Completion Guardian](https://github.com/arasan01/pstack/blob/main/docs/advisor-setup.md) covers the optional advisor. Installation alone does not enable it.
- [Development and verification](https://github.com/arasan01/pstack/blob/main/docs/verification.md) covers testing a checkout rather than updating a user profile.

Use `/skill:name` at the start of a prompt. If skill commands are disabled, name `skill:name` in the request. Check the [native operations reference](../poteto-mode/references/omp-tools.md) for runtime questions. OMP controls model selection through `modelRoles`, agent settings, and `task.agentModelOverrides`. For cost questions, explain which workers and reviews the task needs. There is no separate pstack budget.

## Start a task with `/skill:poteto-mode`

Ask for an outcome and a way to check it. Name the stopping point if the user wants a plan, a preview, or a review only. [Poteto mode](../poteto-mode/SKILL.md) selects a playbook and tracks the steps that apply. Do not make the user list every helper in order.

## Pick a skill

Recommend the narrowest skill that fits. For a broader task, use `/skill:poteto-mode`. Read the selected skill before recommending it. For a skill not listed here, check its description.

| Goal | Start here |
| --- | --- |
| Check what the agent understood | `/skill:in-your-own-words` |
| Improve a prompt without doing the work | `/skill:sharpen` |
| Learn the field's terms and rewrite a description | `/skill:reframe` |
| Trace current code, explain a decision, or teach both together | `/skill:how`, `/skill:why`, or `/skill:teach` |
| Resume a topic across sessions | `/skill:recall` |
| Catch up on this chat in text or a silent video | `/skill:ketchup` or `/skill:ketchup-video` |
| Compare designs before implementation | `/skill:architect` |
| Design, implement, or review an interface | [Choose an interface workflow](#choose-an-interface-workflow) |
| Choose and integrate solutions to the same task | `/skill:arena` |
| Divide work into independent assignments or run a race | `/skill:swarm` |
| Draft a PR description, guide reviewers, or clean up commits | `/skill:make-pr-easy-to-review` |
| Read review threads without changing the PR | `/skill:get-pr-comments` |
| Repair a failing check or resolve a merge conflict | `/skill:fix-ci` or `/skill:fix-merge-conflicts` |
| Maintain a single PR outside poteto-mode | `/skill:babysit` |
| Summarize authored commits over a period | `/skill:what-did-i-get-done` |
| Challenge a diff with several reviewers | `/skill:interrogate` |
| Check what could break outside the diff | `/skill:blast-radius` |
| Audit structure and maintainability | `/skill:nuclear-code-quality-review` |
| Fix a bug with a failing test first | `/skill:tdd` |
| Work on TypeScript | `/skill:typescript-best-practices` |
| Review comments in source code | `/skill:no-comments` |
| Edit prose, clean a diff, or edit Japanese | `/skill:unslop` for prose, `/skill:deslop` for code or Japanese |
| Write docs, PR descriptions, or commit messages | `/skill:technical-writing` |
| Restate the last answer in plain language | `/skill:bro` |
| Build or update a project driver and feature map | `/skill:create-verification-skill` or `/skill:maintain-verification-skill` |
| Prove an invariant or check whether a proof still matches the code | `/skill:create-formal-verification-skill` or `/skill:maintain-formal-verification-skill` |
| Diagram a TLA+ violation path or a Lean 4 proof | `/skill:statechart` |
| Check a performance claim | `/skill:benchmark-checklist` |
| Design a workflow when no playbook fits | `/skill:figure-it-out` |
| Keep a decision log | `/skill:show-me-your-work` |
| Learn from a session and propose personal skill edits | `/skill:better-days` |
| Prevent a recurring mistake | [`/skill:correct`](../correct/SKILL.md) |
| Audit existing instructions and measure which ones to keep | [`/skill:no-prose`](../no-prose/SKILL.md) |

### Choose an interface workflow

Start focused UI requests with [`/skill:human-interface-design`](../human-interface-design/SKILL.md). Read the matching workflow and adapt an [interface prompt](references/recipes.md#設計と計画). Name the operation and what must stay unchanged.

For a new direction, study the working example and try a case that changes the decision. Share a local preview with its own `DESIGN.md` before production edits. For a fix within the approved design, use the existing screen and verify the affected action. A review returns findings only. A specification check does not verify an entire app. A full-app example covers the agreed journey without changing live services.

## Playbooks and principles

[Playbooks](../poteto-mode/SKILL.md#playbooks) run inside `/skill:poteto-mode`. Describe the task rather than inventing a slash command for a playbook.

- **Draft text or open a draft PR?** `/skill:make-pr-easy-to-review` can return the body without publishing. Asking to open a draft PR authorizes [Opening a PR](../poteto-mode/playbooks/opening-a-pr.md) in draft status.
- **PR status or repair?** In [Babysit](../poteto-mode/playbooks/babysit.md), "check PR 123" reads once and stops without writes. "Get PR 123 green" requests repairs up to merge-ready. Neither authorizes a merge. Outside the mode, use the standalone [`/skill:babysit`](../babysit/SKILL.md). Route explicit landing requests to [Shipping](../poteto-mode/playbooks/shipping.md).
- **Plan or preview?** [Multi-phase plan](../poteto-mode/playbooks/multi-phase-plan.md) stops at the plan. [Prototype](../poteto-mode/playbooks/prototype.md) produces something the user can try without changing production code.
- **Resume or pause?** Use Session pickup for one branch or conversation. Use Pause safely to leave a handoff.
- **One task or a queue?** Autonomous run drives one task to its finish condition. [Autopilot-full](../poteto-mode/playbooks/autopilot-full.md) handles independent items. [Autopilot-stack](../poteto-mode/playbooks/autopilot-stack.md) prepares an ordered stack for the user to land.

Use the [general principles index](../poteto-mode/SKILL.md#principles) for engineering decisions and [interface design principles](../human-interface-design/SKILL.md#interface-design-principles) for UI decisions.

## Fix a run that went wrong

- If the agent carried over an old task, start a new request with the skill name, goal, and stopping point.
- If workers overwrote each other, assign separate paths or isolated workspaces. Check the [delegation rules](../poteto-mode/SKILL.md#subagents).
- If the agent reported a green build without demonstrating the result, ask it to drive the actual app or command. Check for a project driver before suggesting a new one.
- If a review omits a suspected issue, check `Dropped` and `Unverified` in the [review report](../interrogate/SKILL.md). Only reproduced findings belong in `Findings`.

## Make pstack my own

- `/skill:better-days` proposes changes from recent work. It saves only after approval. New personal skills go in `~/.agents/skills/better-days-<topic>/`. Only an explicit request such as `/skill:better-days <name> を upstream に反映して` starts a version bump and PR for `arasan01/pstack`.
- `/skill:correct` starts with mistakes agents keep making. `/skill:no-prose` starts with instructions already in the repository. It replaces enforceable rules with checks and compares blinded results with and without the remaining text. For an audit only, ask for findings without edits.
- Use the [authoring playbook](../poteto-mode/playbooks/authoring-a-skill.md) to write a skill and [Eval](../poteto-mode/playbooks/eval.md) to compare its behavior with the original. Keep skill fixes separate from unrelated feature changes.
