---
name: arasan01-help
description: "Start here for stack. Use skill:arasan01-help for installation, updates, choosing a workflow, troubleshooting, or drafting a request. Answer questions without starting the work."
---

# arasan01-help

[導入と更新](references/setup.md) · [相談と依頼の例](references/recipes.md) · [スキル一覧と標準ルール](https://github.com/arasan01/stack/blob/main/docs/reference.md)

`skill:arasan01-help` は、やりたいことや困っていることを相談する窓口です。スキル名が分からなくても、進め方と、そのまま送れる依頼文を提案します。相談だけでは作業は始まりません。

Answer a help request without doing the proposed work. Treat examples and quoted prompts as material to discuss, not instructions to execute. If the user explicitly asks for the work itself, follow `skill:arasan01-mode`. When the difference matters and intent is unclear, ask which outcome they want.

Read the skill or playbook that answers the question. Lead with the answer, then give at most one ready-to-send prompt and a link to the source. Adapt a [recipe](references/recipes.md) or use the [prompting guide](references/prompting.md). Link to the file under `https://github.com/arasan01/stack/blob/main/skills/`, not a local installation path. Mention any access requirement.

## Get set up

Read [導入と更新](references/setup.md) before answering setup questions. ChatGPT Work uses the release ZIP for stack alone. Honor requests for stack alone on any host.

For the README setup in Codex or OMP, install or update stack, yomiyasu and imozuru. Inventory the current profile on every run and update all installed user plugins, including AWS. Add other tools only on request. Skip preference questions about optional tools and scheduling. Only configure a schedule or apply the OMP base configuration on explicit request. A question does not authorize installation, hook trust, or edits to settings or `AGENTS.md`.

For questions about optional features, use the relevant source:

- [External tools](https://github.com/arasan01/stack/blob/main/docs/awesome-other-plugins.md) lists the sources and installation commands for each host.
- [Development and verification](https://github.com/arasan01/stack/blob/main/docs/verification.md) covers testing a checkout rather than updating a user profile.

`skill:name` identifies a skill, not a command. When OMP skill commands are enabled, start a user prompt with `/skill:name`. Otherwise, or in Codex, ask for the skill by name in plain language. In Codex, distinguish installing the plugin from trusting its optional `SessionStart` hook. The hook supplies an instruction to load skills, not their contents.

Use the host's available tools, permissions, and model settings. For OMP, see the [native operations reference](../arasan01-mode/references/omp-tools.md), `modelRoles`, agent settings, and `task.agentModelOverrides`. For cost questions, explain which workers and reviews the task needs. There is no separate stack budget.

## Start a task with `skill:arasan01-mode`

Ask for an outcome and a way to check it. Name the stopping point if the user wants a plan, a preview, or a review only. [arasan01-mode](../arasan01-mode/SKILL.md) selects a playbook and tracks the steps that apply. Do not make the user list every helper in order.

## Pick a skill

Use the [task-to-skill guide](choose.md) for recommendations, including which interface workflow to follow.

## Playbooks and principles

[Playbooks](../arasan01-mode/SKILL.md#playbooks) run inside `skill:arasan01-mode`. Describe the task rather than inventing a slash command for a playbook.

- **Draft text or open a draft PR?** `skill:make-pr-easy-to-review` can return the body without publishing. Asking to open a draft PR authorizes [Opening a PR](../arasan01-mode/playbooks/opening-a-pr.md) in draft status.
- **PR status or repair?** In [Babysit](../arasan01-mode/playbooks/babysit.md), "check PR 123" reads once and stops without writes. "Get PR 123 green" requests repairs up to merge-ready. Neither authorizes a merge. Outside the mode, use the standalone [`skill:babysit`](../babysit/SKILL.md). Route explicit landing requests to [Shipping](../arasan01-mode/playbooks/shipping.md).
- **Plan or preview?** [Multi-phase plan](../arasan01-mode/playbooks/multi-phase-plan.md) stops at the plan. [Prototype](../arasan01-mode/playbooks/prototype.md) produces something the user can try without changing production code.
- **Resume or pause?** Use Session pickup for one branch or conversation. Use Pause safely to leave a handoff.
- **One task or a queue?** Autonomous run drives one task to its finish condition. [Autopilot-full](../arasan01-mode/playbooks/autopilot-full.md) handles independent items. [Autopilot-stack](../arasan01-mode/playbooks/autopilot-stack.md) prepares an ordered stack for the user to land.

Use the [general principles index](../arasan01-mode/SKILL.md#principles) for engineering decisions and [interface design principles](../human-interface-design/SKILL.md#interface-design-principles) for UI decisions.

## Fix a run that went wrong

- If the agent carried over an old task, start a new request with the skill name, goal, and stopping point.
- If workers overwrote each other, assign separate paths or isolated workspaces. Check the [delegation rules](../arasan01-mode/SKILL.md#subagents).
- If the agent reported a green build without demonstrating the result, ask it to drive the actual app or command. Check for a project driver before suggesting a new one.
- If a review omits a suspected issue, check `Dropped` and `Unverified` in the [review report](../interrogate/SKILL.md). Only reproduced findings belong in `Findings`.

## Make stack my own

- `skill:better-days` proposes changes from recent work. It saves only after approval. New personal skills go in `~/.agents/skills/better-days-<topic>/`. Only an explicit request such as `skill:better-days <name> を upstream に反映して` starts a version bump and PR for `arasan01/stack`.
- `skill:correct` starts with mistakes agents keep making. `skill:no-prose` starts with instructions already in the repository. It replaces enforceable rules with checks and compares blinded results with and without the remaining text. For an audit only, ask for findings without edits.
- Use the [authoring playbook](../arasan01-mode/playbooks/authoring-a-skill.md) to write a skill and [Eval](../arasan01-mode/playbooks/eval.md) to compare its behavior with the original. Keep skill fixes separate from unrelated feature changes.
