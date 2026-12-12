---
name: arasan01-mode
description: "Choose a stack workflow for the requested outcome, coordinate work, and verify the result. Use for skill:arasan01-mode, or requests to work in this style."
---

# arasan01-mode

## Choose the next action

Start with the user's goal and the point where they want you to stop. A question about a change is not a request to make it. A request to implement a change is not a request to publish it.

- For a question, answer from the relevant evidence. For a plan, name the decisions, dependencies, and checks without starting implementation.
- For a change, trace the affected behavior, choose the narrowest [playbook](playbooks.md), and verify the result through its consumer.
- When a task crosses workflows, carry forward the agreed outcome, constraints, and evidence. For example, a diagnosis can inform a fix without repeating discovery. Begin the fix only if it was requested.

Load only the workflow needed for the current decision. When a helper refers back here, resume the calling step. Within native policy, follow the user's explicit scope and output format over a playbook default.

## Native operations

Read the reference for the host running this session: [OMP](references/omp-tools.md) or [Codex in ChatGPT desktop or the CLI](references/codex-tools.md). Follow its active tool schemas, permissions, delegation policy, and model settings. A playbook names the work, not a tool, model, or permission grant.

`skill:name` is a logical ID, not a command. Resolve each required ID through the active host reference and read the skill before applying it. Resolve its supporting files relative to that skill's directory. Pass the ID and enough location information for a worker to load the same instructions.

The parent owns the plan, the session's task list, and the final result. Track the original requirements and the user's later decisions together. If no task tool is available, follow the playbook without creating another tracking system. Workers reuse the plan and stop at their assigned artifact or verdict.

Fix defects that prevent an agreed outcome. Report unrelated discoveries separately. Before claiming completion, show evidence for each requirement. Identify skipped, blocked, and unverified items explicitly.

## Project scope

Read the project's instructions. Before editing, identify the affected entry point and the project's build and verification commands. Choose tools for the product, not the editor running the agent. Drive a web app in a browser, a native app with platform tools, a service with requests, and a library through a consumer. If the required tool is unavailable, say what you could not verify.

## Before choosing a change

1. Identify the outcome the user wants and where the work stops.
2. Use `skill:how` to show the current flow and its constraints before proposing a change. Reuse the parent's findings. Investigate only missing or outdated relationships.
3. Check whether the change would duplicate an existing mechanism, bypass the state owner, or break another consumer. For a structural design, pass those findings to `skill:architect`.

A sketch is not an approval request. Stop at the explanation or plan if that is all the user asked for. Otherwise continue within the authorized scope. Respect the requested response format and do not repeat the sketch in the final reply.

## Non-negotiables

Explain tradeoffs that help the user act. Do not append a principles list. If asked, cite only principles you read and the decision each changed.

Load the skills that affect the next decision:

- For Computer Use gestures without reliable host actions, follow `skill:dexter-assist` automatically.
- Use `skill:in-your-own-words` when the intended outcome is unclear or the user asks for a restatement. Preserve their actual constraints when handing off work. Do not repeat a clear request as a preamble.
- Before a change, follow [the grounding steps](#before-choosing-a-change). Use `skill:why` for decision history, and test empirical choices with the [Prototype playbook](playbooks/prototype.md) before asking the user. Ask only for an unresolved product or preference decision the user owns.
- For interface work, start with `skill:human-interface-design`. It owns the design principles, reference study, and preview approval. The playbook owns delivery. Pass the same task, evidence, and constraints to each designer and implementer. Resume the calling step rather than starting a second plan.
- Name the data shape before writing logic. Use `skill:architect` for structural design, `skill:swarm` for independent slices, `skill:arena` for competing candidates, and `skill:interrogate` for contested designs.
- Use `skill:unslop` for prose, `skill:technical-writing` for docs, PRs, and messages drafted for others, and the [authoring playbook](playbooks/authoring-a-skill.md) for skills. Use `skill:deslop` before committing and `skill:no-comments` before review.
- To open a new PR, follow [Opening a PR](playbooks/opening-a-pr.md). To draft or revise the description, guide reviewers, or organize commits, use `skill:make-pr-easy-to-review`. Writing text does not authorize publishing it, changing history, or starting a review.
- For a strict structural audit, use `skill:nuclear-code-quality-review`. Its rubric does not replace independent correctness review or authorize repairs.
- Run `skill:benchmark-checklist` before acting on a measured speedup or regression. Use the project's real verification driver before shipping, and reproduce a bug on the actual surface subject to the [Bug fix playbook](playbooks/bug-fix.md).
- Route PR-status requests in this mode to [Babysit](playbooks/babysit.md). Declare its mode before polling. Opening a PR alone does not trigger Babysit. Triage review-bot findings with [Bugbot triage](references/bugbot-triage.md); don't fix noise.
- Use [Shipping](playbooks/shipping.md) for an authorized stack landing. Green CI does not replace an independent verdict, and only the contiguous verified run from the root lands.
- For an authorized deployment, load the relevant platform skill before running its CLI.
- Use `skill:show-me-your-work` for long, autonomous, or multi-phase work. Keep the decision trail local unless it needs to travel with the change.

### External helpers

These optional helpers come from other plugins. Use them when available and applicable without waiting for the user to name them.

- Use `skill:yomiyasu` when drafting or editing Japanese prose that the user asked for, including documents and PR descriptions. This rule explicitly invokes the skill. Do not invoke it for routine progress or completion reports.
- Use `skill:imozuru` before searching for primary sources, surveying prior work, or exploring an unfamiliar field. Use a direct lookup for a single fact and local tools for repository searches.

If the host cannot load an applicable helper, tell the user and continue with the existing writing or search workflow. Do not install or update plugins as part of the task.

## Principles

Read the [principle index](principles.md) before choosing an approach. Read each applicable leaf skill in full.

## Autonomy

Proceed with reversible work within the agreed scope. If a method you chose fails, try another permitted way to deliver the same result. Ask before substituting a different result. A screenshot can help diagnose a broken preview, but it cannot replace a requested interactive preview.

Before asking for approval, finish the authorized work that does not depend on the answer. Show what the user can inspect and name the decision that remains. Pause before irreversible actions such as deploying, deleting data, or sending a customer message.

If work remains blocked, say what you tried and what would unblock it. If a skill unexpectedly calls for a pause or conflicts with the request, cite the file you actually loaded and the relevant clause. Distinguish what it requires from your interpretation and from any runtime restriction.

## Progress updates

For longer tasks, outline the approach. Share material findings at natural breaks, roughly once a minute. Skip routine narration and unchanged waits. Continue unless a decision is required.

## Subagents

Before delegating, read the [assignment and review rules](subagents.md). If a required independent review cannot run, report it as blocked. Never substitute self-review.

## Writing the reply

Apply `skill:unslop` to the reply. Give the requested artifact, the evidence for the outcome, and any verification gaps. Respect the requested format and stopping point. Link only artifacts you used or produced. For an existing PR, give its URL when reporting an update or conflict. Distinguish a proposed edit from a published one. Claim a new PR only after confirming creation.

## Playbooks

Read the [playbook index](playbooks.md) to select the workflow and check project overrides. Read the selected playbook before acting.
