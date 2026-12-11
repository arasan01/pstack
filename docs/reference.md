# pstack reference

Start with [poteto-help](../skills/poteto-help/SKILL.md) for [installation and updates](../skills/poteto-help/references/setup.md) and [your first request](../skills/poteto-help/references/recipes.md#最初の相談と作業依頼).

## Slash commands

Refer to a skill by its native `skill:name` ID. When skill commands are enabled, invoke it with `/skill:name`. Native agent and model configuration remains in control.

Find each skill's instructions in the [skills tree](../skills/).

| command | use it when |
| --- | --- |
| `/skill:poteto-mode` | default entry point; map the current system and check the change boundary before choosing an approach |
| `/skill:in-your-own-words` | restate the user's goal and the problem before starting |
| `/skill:sharpen` | deepen a prompt without expanding its scope; ask for small prototypes when an experiment can settle a choice |
| `/skill:reframe` | find the expert terms for what you are building, check the sources, and rewrite your description |
| `/skill:ketchup` | catch up on this chat's changes and every decision waiting on the user |
| `/skill:ketchup-video` | explain this chat's changes in a short silent subtitled video with decisions in text |
| `/skill:how` | explain the current system or draw a source-grounded pre-change sketch of the feature, state owners and target region |
| `/skill:why` | explain the reasons for a change from commits, PR discussions, and other sources when the record is thin |
| `/skill:architect` | design caller interfaces and state ownership, comparing alternatives where the choice is open |
| `/skill:arena` | run independent candidates, synthesize the best parts, and use a cross-judge only when a different model family is confirmed |
| `/skill:interrogate` | challenge a change with execution-backed findings and report blocked serious risks separately |
| `/skill:better-days` | run without arguments to review recent work and propose local skill updates; explicitly request upstream to include a version bump and PR |
| `/skill:correct` | find the mistakes agents keep repeating in a repo and make each one impossible, enforced at the highest level that works |
| [`/skill:no-prose`](../skills/no-prose/SKILL.md) | audit agent instructions, replace enforceable rules with checks, and compare full, domain-only, and minimal instructions in a [blinded evaluation](../skills/poteto-mode/playbooks/eval.md) |
| `/skill:tdd` | fix a bug by writing the failing test first, then the fix |
| `/skill:benchmark-checklist` | vet a measured speedup or regression (limiter, tuning, errors, repeat runs, end-to-end relevance) before you report or act on it |
| `/skill:typescript-best-practices` | ground type-system discipline in TypeScript syntax |
| `/skill:teach` | explain a concrete case and what changes when one condition differs |
| `/skill:swarm` | check independent targets or run a race, accounting for failed or missing results |
| `/skill:technical-writing` | write docs, RFCs, readmes, PR descriptions, and commit messages to one layered standard |
| `/skill:bro` | restate the last message in plain human language, no jargon |
| `/skill:figure-it-out` | design a rigorous, auditable playbook for a task no bundled playbook fits |
| `/skill:show-me-your-work` | log decisions to a reviewable tsv decision trail |
| `/skill:blast-radius` | find what a change could break beyond the diff and prove safety by running code |
| `/skill:recall` | catch up on recent working context from chat history, live state, and the shared record |
| `/skill:poteto-help` | answer a question about pstack with the prompt to send and the file the answer came from |
| `/skill:unslop` | clean up writing by removing AI tells |
| `/skill:no-comments` | strip comments before review, fix the accepted findings, encode claimed constraints |
| `/skill:create-verification-skill` | generate a project-local verification skill and feature map |
| `/skill:maintain-verification-skill` | re-sync a drifted verification skill and its feature map |
| `/skill:create-formal-verification-skill` | generate a project-local check for a high-risk property beyond the cases tests reach |
| `/skill:maintain-formal-verification-skill` | re-sync formal verification with changed code and distinguish drift from bugs |
| `/skill:statechart` | show a TLA+ model's state transitions and shortest violation paths, or a Lean 4 proof's dependencies, proof tree, and gaps |
| `/skill:deslop` | clean a code diff or edit Japanese prose, PR text, and reports without changing facts |
| [`/skill:human-interface-design`](../skills/human-interface-design/SKILL.md) | design or review app UI across mobile, desktop, web, OBS, and DAW plugins |
| `/skill:babysit` | monitor an open PR, fix CI/comments, keep it merge-ready |
| `/skill:nuclear-code-quality-review` | extremely strict maintainability audit |
| `/skill:make-pr-easy-to-review` | draft or revise a PR description from the diff, suggest where to start reviewing, or organize commits on request |
| `/skill:fix-ci` | find failing PR checks, inspect logs, apply focused fixes |
| `/skill:fix-merge-conflicts` | non-interactively resolve merge conflicts, validate, finalize |
| `/skill:get-pr-comments` | fetch and summarize review comments from the active PR |
| `/skill:what-did-i-get-done` | summarize authored commits over a user-chosen period |

## Native Oh My Pi (OMP) architecture

pstack installs as a canonical OMP package at the repository root:
- **Skills (`skills/`)**: Discovered natively by OMP. Skills contain procedural guidance and playbooks.
- **Specialist agents (`agents/`)**: [architect](../agents/architect.md) uses the architecture skill and lists its native model preferences. [comment-sicko](../agents/comment-sicko.md) audits comments. Project and user agent definitions take native precedence.
- **Rules (`rules/`)**: See [default session rules](#default-session-rules) and [additional review criteria](#additional-review-criteria).
- **Model roles and execution**: Native `modelRoles`, `task.agentModelOverrides`, permissions, delegation, reasoning, fallback, and session lifecycle remain authoritative. pstack does not maintain a second runtime or parallel model sheet.
- **Advisor example (`advisors/scope-completion/WATCHDOG.yml`)**: The opt-in Scope & Completion Guardian checks for unfinished, actionable work at the main agent's final yield. OMP discovers rosters from user and project locations, not installed packages. See [advisor setup](#scope-and-completion-advisor).
- **Shared workflow guidance**: `skill:poteto-mode` owns scope, stopping and evidence instructions. Playbook delegates read its [worker brief](../skills/poteto-mode/worker.md). Native settings and the accepted brief determine agents, models and permissions.

## Default session rules

OMP adds the [personality rule](../rules/personality.md) and the [tool routing rule](../rules/tool-routing.md) to the main session and its `task` subagents. The personality rule sets Japanese communication and working conventions. The tool routing rule selects dedicated tools for file and data operations and tells agents to switch tools when `bash` returns `Blocked:`. It does not change `bashInterceptor`.

The [poteto-mode rule](../rules/poteto-mode.md) requires `poteto-mode` only in the `main` system prompt. Subagents do not receive this rule. They can still use `poteto-mode` when their assignment calls for it.

To disable a bundled rule, add its name (`personality`, `tool-routing`, or `poteto-mode`) to `ttsr.disabledRules`, preserving existing entries. The rule named `personality` is separate from the OMP setting of the same name. pstack does not change `APPEND_SYSTEM.md`.

## Additional review criteria

The bundled [nuclear review rule](../rules/nuclear-review.md) uses `alwaysApply: true` and `agents: [reviewer]`. OMP injects its instructions into the `reviewer` system prompt, including reviewers launched by `/review` and direct task calls. Main sessions and other agent names do not receive this rule.

The rule asks the reviewer to read `skill://nuclear-code-quality-review`; the URI is not an automatic expansion of the skill body. Native skill discovery and same-name overrides remain authoritative. Existing reviewer definitions, models and tools are not replaced. The added criteria cover structural and maintainability regressions and concrete simplification opportunities, while preserving assigned scope, diff evidence, read-only execution and structured output. The skill's standalone report-file workflow does not apply.

To disable this addition, add `nuclear-review` to `ttsr.disabledRules` in the desired native configuration scope, preserving any existing entries. Disabling rule discovery with `--no-rules` also disables it, along with all other discovered rules.

See [verification](verification.md#check-changed-skill-behavior) for the loading and isolation checks. Prompt inspection proves rule delivery, not that a model followed the rubric or found every issue.

## Scope and completion advisor

The [Scope & Completion Guardian roster](../advisors/scope-completion/WATCHDOG.yml) reviews each final yield of the main agent. It sends one `concern` only when the transcript shows an unmet requirement and the agent can take the next step without new input or permission. The advisor stays silent when the task is complete, the stop is intentional, or the agent must wait. Its name is `pstack-scope-completion` to avoid replacing an existing default advisor.

OMP does not discover `WATCHDOG.yml` inside installed packages. Installing pstack does not register or enable this advisor. Follow the [Advisor setup guide](advisor-setup.md) to add it or update an existing entry in its original roster.

Check all discovered user and project rosters before adding it. Advisors merge by slug, not by field; a more-specific entry replaces an entry with the same slug. A new roster replaces the implicit default advisor. Explicitly named advisors with other slugs remain and can increase review usage and cost.

The entry sets `reviewMode: agent-end` and `reviewInterval: 1`. OMP captures intermediate tool rounds for the final review but does not review them separately. `syncBacklog: 1` waits up to 30 seconds at a scheduled boundary; a late note can still arrive. This cadence comes from the roster, not the global `advisor.reviewMode`.

The entry grants only `advise` and omits primary reasoning from the input. The omitted model resolves through the native `advisor` role. `advisor.continueSeverity` defaults to `concern`, so an accepted note can resume the agent if OMP allows it. Deliberate interruption, plan mode, and cooldown can prevent automatic continuation. pstack does not change those settings.

Advisor notes do not replace required independent review or grant permission to narrow acceptance criteria. See [OMP's Advisor guide](https://github.com/can1357/oh-my-pi/blob/v19.4.0/docs/advisor-watchdog.md) for discovery, model resolution, and delivery.

## Configuration and dependencies

[The arasan01 OMP base configuration](../config.yml) sets `personality: none` so pstack supplies the working policy. Installing pstack does not apply the file. The [full setup prompt](../skills/poteto-help/references/setup.md#omp-に環境全体のセットアップと更新を依頼する) covers replacing the target profile's configuration. Set up provider credentials and any `WATCHDOG.yml` rosters separately. Verify model availability with `omp models --json`. The base configuration enables automatic updates for OMP and installed marketplace plugins.

Install dependencies for the workflows you use:

| Dependency | When you need it |
| --- | --- |
| GitHub CLI, `gh` | PR monitoring and shipping. Authenticate with `gh auth login`. |
| Bun | Bundled `watch-pr` scripts under `skills/poteto-mode/scripts`. |
| everystate | `statechart` TLA+ model checking. CI and the mise fallback use everystate 0.4.8. |
| Lean 4 and Lake | `statechart` proof charts. Use Lean v4.34.1. See the [statechart skill](../skills/statechart/SKILL.md) for toolchain selection. |

## Maintenance

### Repository layout

```text
package.json                 Canonical OMP package manifest
VERSION                      Canonical version file
skills/                      Shared skills, principles, playbooks, and scripts
agents/                      Semantic specialist agent definitions
rules/                       Always-on and agent-scoped prompt guidance
advisors/                    Opt-in native WATCHDOG roster examples
tools/                       Package validator and verification smoke runners
tests/                       Unit, invariant, and validation test suites
docs/                        Documentation and verification guidance
assets/                      Diagrams and package icons
```

### Checks and verification

Run the package validator and unit tests:

```shell
bun run validate
bun test tests/
```

To run the OMP smoke suite in an isolated environment:

```shell
bun run test:smoke --discovery-only
```

See [the verification guide](verification.md) for script checks and live OMP checks.
