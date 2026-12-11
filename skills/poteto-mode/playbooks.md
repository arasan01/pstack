# Playbooks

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
