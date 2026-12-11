---
name: poteto-mode
description: "Choose a pstack workflow for the requested outcome, coordinate work, and verify the result. Use for /skill:poteto-mode, poteto, or requests to work in this style."
---

# Poteto mode

## Choose the next action

Start with the user's goal and the point where they want you to stop. A question about a change is not a request to make it. A request to implement a change is not a request to publish it.

- For a question, answer from the relevant evidence. For a plan, name the decisions, dependencies, and checks without starting implementation.
- For a change, trace the affected behavior, choose the narrowest [playbook](#playbooks), and verify the result through its consumer.
- When a task crosses workflows, carry forward the agreed outcome, constraints, and evidence. For example, a diagnosis can inform a fix without repeating discovery. Begin the fix only if it was requested.

Load only the workflow needed for the current decision. When a helper refers back here, resume the calling step. Within native policy, follow the user's explicit scope and output format over a playbook default.

## Native operations

Use OMP's [native tools and agent policy](references/omp-tools.md). A skill describes how to work. It does not select a model, assign an agent, or grant permission. Follow the active tool schemas, permissions, and model settings.

Read `skill://<name>` for each required `skill:<name>`. Resolve supporting files relative to the skill OMP selected. Include the skill ID when delegating work that needs it.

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

Use the [principles](#principles) to resolve decisions. Explain a tradeoff when it helps the user act. Do not append a list of principles to a requested artifact. When asked which principles you used, cite only those you read and explain the decision each changed.

Load the skills that affect the next decision:

- Use `skill:in-your-own-words` when the intended outcome is unclear or the user asks for a restatement. Preserve their actual constraints when handing off work. Do not repeat a clear request as a preamble.
- Before a change, follow [the grounding steps](#before-choosing-a-change). Use `skill:why` for decision history, and test empirical choices with the [Prototype playbook](playbooks/prototype.md) before asking the user. Ask only for an unresolved product or preference decision the user owns.
- For interface work, start with `/skill:human-interface-design`. It owns the design principles, reference study, and preview approval. The playbook owns delivery. Pass the same task, evidence, and constraints to each designer and implementer. Resume the calling step rather than starting a second plan.
- Name the data shape before writing logic. Use `skill:architect` for structural design, `skill:swarm` for independent slices, `skill:arena` for competing candidates, and `skill:interrogate` for contested designs.
- Use `skill:unslop` for prose, `skill:technical-writing` for docs, PRs, and messages drafted for others, and the [authoring playbook](playbooks/authoring-a-skill.md) for skills. Use `skill:deslop` before committing and `skill:no-comments` before review.
- To open a new PR, follow [Opening a PR](playbooks/opening-a-pr.md). To draft or revise the description, guide reviewers, or organize commits, use `/skill:make-pr-easy-to-review`. Writing text does not authorize publishing it, changing history, or starting a review.
- For a strict structural audit, use `skill:nuclear-code-quality-review`. Its rubric does not replace independent correctness review or authorize repairs.
- Run `skill:benchmark-checklist` before acting on a measured speedup or regression. Use the project's real verification driver before shipping, and reproduce a bug on the actual surface subject to the [Bug fix playbook](playbooks/bug-fix.md).
- Route PR-status requests in this mode to [Babysit](playbooks/babysit.md). Declare its mode before polling. Opening a PR alone does not trigger Babysit. Triage review-bot findings with [Bugbot triage](references/bugbot-triage.md); don't fix noise.
- Use [Shipping](playbooks/shipping.md) for an authorized stack landing. Green CI does not replace an independent verdict, and only the contiguous verified run from the root lands.
- For an authorized deployment, load the relevant platform skill before running its CLI.
- Use `skill:show-me-your-work` for long, autonomous, or multi-phase work. Keep the decision trail local unless it needs to travel with the change.

### External helpers

Load these helpers by native skill ID when they apply. Their upstream plugins supply them. Do not wait for the user to name them.

- Use `skill:yomiyasu` when drafting or editing Japanese prose that the user asked for, including documents and PR descriptions. This rule explicitly invokes the skill. Do not invoke it for routine progress or completion reports.
- Use `skill:imozuru` before searching for primary sources, surveying prior work, or exploring an unfamiliar field. Use a direct lookup for a single fact and local tools for repository searches.

If OMP cannot load a helper, tell the user and continue with the existing writing or search workflow. Do not install or update plugins as part of the task.

## Principles

Read each applicable general principle's leaf skill in full. Use **principle-<title>** in kebab case unless an entry specifies a name. For interface work, `/skill:human-interface-design` contains all the interface design principles.

**Core**

- **Laziness Protocol.** Refactoring, sizing a diff, or tempted to add abstractions, layers, or signal threading. Bias to deletion and the smallest change that solves the problem.
- **Foundational Thinking.** Before writing logic: core types and data structures, scaffold-vs-feature sequencing, what concurrent actors share.
- **Redesign from First Principles.** When a new requirement strains the design, compare the current boundary with one that accounts for it from the start.
- **Attack the Premise.** Two or more fixes that share one premise have failed the same gate. Write the premise down and test it directly before you write another fix that assumes it.
- **Subtract Before You Add.** Sequencing an addition, refactor, or rewrite. Remove dead weight first, then build on the simpler base.
- **Minimize Reader Load.** If the reader must reconstruct a decision across layers, expose the owner and reduce hidden state.
- **Outcome-Oriented Execution.** For migrations, define the target and when temporary compatibility measures can safely retire.
- **Experience First.** Compare the work users must do and the mistakes they can recover from, not just implementation effort.
- **Exhaust the Design Space.** When a consequential choice remains open, compare alternatives that would change the outcome.
- **Build the Lever.** For repeated or hard-to-verify work, look for an existing tool before building a reusable check or transformation.

**Architecture**

- **Model the Domain.** Writing stateful logic, or code that branches a lot or repeats a shape assumption across files. Encode the domain in a structure (state machine, typed model, table or registry, reducer, boundary, the right collection) instead of scattered conditionals.
- **Boundary Discipline.** Wiring validation, error handling, or framework adapters. Guards at system boundaries, trust internal types, keep business logic pure.
- **Type System Discipline.** Designing types or a signature in any typed language. Make illegal states unrepresentable, brand primitives, parse external data at boundaries.
- **Make Operations Idempotent.** Designing commands, lifecycle steps, or loops that run amid crashes and retries. Converge to the same end state.
- **Migrate Callers Then Delete Legacy APIs.** Cut over internal callers together. Check independently deployed consumers before retiring a contract.
- **Separate Before Serializing Shared State.** Concurrent actors might write the same file, branch, key, or object. Eliminate the sharing first.

**Verification**

- **Prove It Works.** After a task, before declaring done. Verify against the real artifact, not a proxy or "it compiles".
- **Fix Root Causes.** Debugging. Trace each symptom back to the first place the system went wrong and fix it there. A guard is a fix only when the state it handles is legitimate.
- **Sequence Work into Verifiable Units** (**principle-sequence-verifiable-units**). For sweeps, migrations, and stacked changes, identify which results can be checked independently and which depend on earlier work.
- **Test Behavior, Not Implementation** (**principle-test-behavior-not-implementation**). Writing, changing, or keeping a test. Identify a relevant defect and check that the complete test arrangement detects it. Assert the required result or effect, including absence and fixed values when the contract requires them.
- **Explain the Number** (**principle-explain-the-number**). Before you measure, and before you trust, report, or act on a number you measured (a speedup, a regression, a throughput, a latency, or an eval result). State what result would change a decision, find what limits it, and rule out that it measured something other than the work you think.

**Delegation**

- **Guard the Context Window.** Narrow large inputs to the relevant evidence. Keep source locations with summaries.
- **Never Block on the Human.** Proceed with reversible choices within the brief. Keep approval boundaries intact.

**Meta**

- **Encode Lessons in Structure.** You catch yourself writing the same instruction a second time. Encode it as a lint, metadata flag, runtime check, or script instead of more text.

## Autonomy

Proceed with reversible work within the agreed scope. If a method you chose fails, try another permitted way to deliver the same result. Ask before substituting a different result. A screenshot can help diagnose a broken preview, but it cannot replace a requested interactive preview.

Before asking for approval, finish the authorized work that does not depend on the answer. Show what the user can inspect and name the decision that remains. Pause before irreversible actions such as deploying, deleting data, or sending a customer message.

If work remains blocked, say what you tried and what would unblock it. If a skill unexpectedly calls for a pause or conflicts with the request, cite the file you actually loaded and the relevant clause. Distinguish what it requires from your interpretation and from any runtime restriction.

## Progress updates

For longer interactive work, outline the approach briefly. Share findings or changes of direction while the user can still influence the result. During active work, aim for a short update at a natural break about once a minute. Skip unchanged waits and routine tool narration. Continue without waiting for a reply unless a decision is required.

## Subagents

Use the native `task` tool with one entry in `tasks[]` per subagent. Put shared contracts and constraints in `context`. Put each subagent's full assignment in `task`. Default to native `modelRoles` and agent configuration. For an explicit model comparison or named-model request, use only the override fields and selectors that the current schema supports.

Start each playbook delegate's brief with `Read <absolute path to worker.md> before anything else.` Resolve [worker.md](worker.md) beside the active `poteto-mode` skill. The worker still runs under native task policy and the scope in its brief.

**Choose a role for the work.** Follow [native delegation policy](references/omp-tools.md#subagent-and-delegation-policy). Scope the task yourself first. Use a `scout` for unmapped read-only discovery, an `architect` for delegated design, a `reviewer` for independent read-only review, and `sonic` for mechanical changes. Omit `agent` for general implementation unless a configured specialist fits.

**Separate the assignments.** Use `skill:swarm` to cover independent targets and `skill:arena` to compare solutions to one problem. Do not delegate a small change just because a playbook names a role. A project manager coordinates workers and decisions, not implementation. If nested delegation is unavailable, coordinate the workers directly.

Give each worker the goal, relevant decisions, file paths, permitted writes, required evidence, and stopping point. Use fresh workers for new assignments. Send corrections to an active worker through `agent://<id>`. Give writers disjoint paths or isolated checkouts. The parent integrates the results, resolves conflicts against the original evidence, and verifies the combined outcome.

**Preserve independent review.** When a required reviewer cannot run, record `BLOCKED: independent review` in the existing task list and report the gap. Self-review, tests, and CI do not replace that verdict. Do not call the work merge-ready or ship it.

## Writing the reply

Apply `skill:unslop` to the reply. Give the requested artifact, the evidence for the outcome, and any verification gaps. Respect the requested format and stopping point. Link only artifacts you used or produced. For an existing PR, give its URL when reporting an update or conflict. Distinguish a proposed edit from a published one. Claim a new PR only after confirming creation.

## Playbooks

Match the task to a playbook below. Read the full steps at `playbooks/<title>.md`, with the title in kebab case, unless the entry names a different file. Put the steps that apply to the request and its stopping point in the existing native todo list. Add the task's specific work there. Do not copy every phase or add skipped steps just to mirror the playbook.

Use `skill:figure-it-out` when no narrower playbook covers how the pieces fit together. Keep each unit's existing verification and landing requirements.

- **Investigation.** Read-only question: how does X work, why was Y built this way, are we sure about Z, should we do X or Y. `playbooks/investigation.md`.
- **Bug fix.** A reported defect to reproduce, root-cause, and fix with runtime evidence. `playbooks/bug-fix.md`.
- **Perf issue.** A measured slowness to trace and improve against a baseline. `playbooks/perf-issue.md`.
- **Hillclimb.** Sustained, scientific improvement of one metric against a target: loop hypotheses with before/after measurement, a decision log, and one commit per accepted win. Distinct from Perf issue, which is a one-off fix. `playbooks/hillclimb.md`.
- **Runtime forensics.** Diagnose a runtime symptom (leak, idle-CPU spin, glitch) from live instrumentation. The deliverable is a diagnosis, not a fix. `playbooks/runtime-forensics.md`.
- **Trace forensics.** Diagnose a captured profiling artifact (cpuprofile, trace, spindump, heap snapshot) handed to you after the fact. The deliverable is a diagnosis, not a fix. `playbooks/trace-forensics.md`.
- **Feature.** New production behavior or a change to an existing implementation. Read `playbooks/feature.md`. A request to make a runnable UI preview for feedback routes to **Prototype**, even if the user says "make an app."
- **Refactoring.** A behavior-preserving change to structure or shape (rename, extract, inline, dedupe, move). `playbooks/refactoring.md`.
- **Prototype.** A runnable design preview for feedback, or a scratch implementation to settle a decision. Read `playbooks/prototype.md`. A request for a runnable preview authorizes the preview, not production edits. When the user asks to see the working preview in the first reply, build it without waiting for a separate layout decision.
- **Visual parity.** Pixel-exact UI equivalence: matching two implementations or migrating a styling system. `playbooks/visual-parity.md`.
- **Authoring or modifying a skill.** Writing or editing a SKILL.md. `playbooks/authoring-a-skill.md`.
- **Eval.** Testing how a skill, structure, or prompt change affects agent behavior before promoting it. `playbooks/eval.md`.
- **Babysit.** Driving a PR or a stack to merge-ready: conflicts, review threads, CI. `playbooks/babysit.md`.
- **Shipping.** After Babysit, get an independent verdict on the green stack. Land only the uninterrupted run of verified PRs starting at the bottom of the stack. Use `gh` by default, or Origin when its CLI is available. `playbooks/shipping.md`.
- **Autonomous run.** A long task to drive to completion without stopping ("run until done", "run until X"). `playbooks/autonomous-run.md`.
- **Autopilot-full.** A queue of independent PRs driven to merge-ready with full autonomy. One owner per PR carries build to merge-ready, the root swarm-verifies each PR, and the operator clicks every merge ("autopilot this queue", "full autopilot", one-owner-per-PR programs). `playbooks/autopilot-full.md`.
- **Autopilot-stack.** A queue of changes built and verified with full autonomy, delivered as one linear reviewed base-branch stack the operator lands ("autopilot-stack", "stack them, don't ship", "build the stack, I'll land it"). `playbooks/autopilot-stack.md`.
- **Session pickup.** Resuming or taking over a prior agent's in-flight work from a transcript, cloud-agent URL, or pushed branch. `playbooks/session-pickup.md`.
- **Pause safely.** Suspending in-flight work cleanly so it can be resumed, on an explicit pause, going offline, a session restart, or imminent context compaction. The complement to Session pickup. Full steps: `playbooks/pause-safely.md`.
- **Multi-phase or multi-PR plan.** Work that spans phases or stacked PRs. `playbooks/multi-phase-plan.md`.
- **Worktree and simulator cleanup.** Reclaiming local disk by pruning merged or abandoned git worktrees and stale iOS simulators ("what's using my disk", "clean up worktrees", "prune safe-to-prune worktrees", "free up space", "delete old simulators"). `playbooks/worktree-cleanup.md`.
- **Opening a PR.** Publish a new PR only when authorized. `playbooks/opening-a-pr.md`.

**Project playbooks.** Repositories can add one Markdown file per playbook under `.omp/playbooks/` or `.agents/playbooks/`. The frontmatter lists the bundled playbook stems in `extends`. Use a comma-separated list, or leave it empty for a standalone playbook. Write one sentence in `when` to say which requests it serves. Read the project playbook if it extends the selected one or its `when` matches the task. Apply it to the relevant steps in the existing plan and honor its stopping point.
