# stack reference

Start with [arasan01-help](../skills/arasan01-help/SKILL.md) for [installation and updates](../skills/arasan01-help/references/setup.md) and [your first request](../skills/arasan01-help/references/recipes.md#最初の相談と作業依頼).

## Skills

`skill:name` is a logical ID in the shared [skills tree](../skills/), not a command. Oh My Pi (OMP), Codex CLI, and Codex in ChatGPT desktop each control discovery, available tools, permissions, and model selection.

| Skill ID | Use it when |
| --- | --- |
| `skill:arasan01-mode` | default entry point; map the current system and check the change boundary before choosing an approach |
| [`skill:dexter-assist`](../skills/dexter-assist/SKILL.md) | assist a visible mouse gesture with an explicitly configured Dexter client |
| `skill:in-your-own-words` | restate the user's goal and the problem before starting |
| `skill:sharpen` | deepen a prompt without expanding its scope; ask for small prototypes when an experiment can settle a choice |
| `skill:reframe` | find the expert terms for what you are building, check the sources, and rewrite your description |
| `skill:ketchup` | catch up on this chat's changes and every decision waiting on the user |
| `skill:ketchup-video` | recap this chat in a subtitled video, narrate Japanese recaps and list decisions in text |
| [`skill:launch-video`](../skills/launch-video/SKILL.md) | turn a product brief or release notes into a script, timed storyboard, or finished video |
| `skill:how` | explain the current system or draw a source-grounded pre-change sketch of the feature, state owners and target region |
| `skill:why` | explain the reasons for a change from commits, PR discussions, and other sources when the record is thin |
| `skill:architect` | design caller interfaces and state ownership, comparing alternatives where the choice is open |
| `skill:arena` | run independent candidates, synthesize the best parts, and use a cross-judge only when a different model family is confirmed |
| `skill:interrogate` | challenge a change with execution-backed findings and report blocked serious risks separately |
| `skill:better-days` | run without arguments to review recent work and propose local skill updates; explicitly request upstream to include a version bump and PR |
| `skill:correct` | find the mistakes agents keep repeating in a repo and make each one impossible, enforced at the highest level that works |
| [`skill:no-prose`](../skills/no-prose/SKILL.md) | audit agent instructions, replace enforceable rules with checks, and compare full, domain-only, and minimal instructions in a [blinded evaluation](../skills/arasan01-mode/playbooks/eval.md) |
| `skill:tdd` | fix a bug by writing the failing test first, then the fix |
| `skill:benchmark-checklist` | vet a measured speedup or regression (limiter, tuning, errors, repeat runs, end-to-end relevance) before you report or act on it |
| `skill:typescript-best-practices` | ground type-system discipline in TypeScript syntax |
| `skill:teach` | explain a concrete case and what changes when one condition differs |
| `skill:swarm` | check independent targets or run a race, accounting for failed or missing results |
| `skill:technical-writing` | write docs, RFCs, readmes, PR descriptions, and commit messages to one layered standard |
| `skill:bro` | restate the last message in plain human language, no jargon |
| `skill:figure-it-out` | design a rigorous, auditable playbook for a task no bundled playbook fits |
| `skill:show-me-your-work` | log decisions to a reviewable tsv decision trail |
| `skill:blast-radius` | find what a change could break beyond the diff and prove safety by running code |
| `skill:recall` | catch up on recent working context from chat history, live state, and the shared record |
| `skill:arasan01-help` | answer a question about stack with the prompt to send and the file the answer came from |
| `skill:unslop` | clean up writing by removing AI tells |
| `skill:no-comments` | strip comments before review, fix the accepted findings, encode claimed constraints |
| `skill:create-verification-skill` | generate a project-local verification skill and feature map |
| `skill:maintain-verification-skill` | re-sync a drifted verification skill and its feature map |
| `skill:create-formal-verification-skill` | generate a project-local check for a high-risk property beyond the cases tests reach |
| `skill:maintain-formal-verification-skill` | re-sync formal verification with changed code and distinguish drift from bugs |
| `skill:statechart` | show a TLA+ model's state transitions and shortest violation paths, or a Lean 4 proof's dependencies, proof tree, and gaps |
| `skill:deslop` | clean a code diff or edit Japanese prose, PR text, and reports without changing facts |
| [`skill:human-interface-design`](../skills/human-interface-design/SKILL.md) | design or review app UI across mobile, desktop, web, OBS, and DAW plugins |
| `skill:babysit` | monitor an open PR, fix CI/comments, keep it merge-ready |
| `skill:nuclear-code-quality-review` | extremely strict maintainability audit |
| `skill:make-pr-easy-to-review` | draft or revise a PR description from the diff, suggest where to start reviewing, or organize commits on request |
| `skill:fix-ci` | find failing PR checks, inspect logs, apply focused fixes |
| `skill:fix-merge-conflicts` | non-interactively resolve merge conflicts, validate, finalize |
| `skill:get-pr-comments` | fetch and summarize review comments from the active PR |
| `skill:what-did-i-get-done` | summarize authored commits over a user-chosen period |

## Codex CLI and ChatGPT desktop

The marketplace entry in `.agents/plugins/marketplace.json` points to `./`. The root Agent Plugins 1.0.0 manifest, `plugin.json`, exposes the same `skills/` as OMP. Internal skills use `policy.allow_implicit_invocation: false` in their own `agents/openai.yaml`. This disables implicit selection. It does not hide them.

When trusted and enabled, the `SessionStart` hook in `hooks/hooks.json` asks Codex to read `skill:arasan01-mode` and, for UI work, `skill:human-interface-design`. The hook supplies instructions, not skill bodies. It does not edit settings or `AGENTS.md`. [arasan01-help](../skills/arasan01-help/references/setup.md#codex-で自動で使う場合) describes trust and the optional project-level alternative.

OMP rules, specialist definitions, and profile settings below apply to OMP only. A workflow that needs session history, independent workers, or a browser depends on what the current host exposes and permits.

## Native Oh My Pi (OMP) architecture

stack installs as a canonical OMP package at the repository root:
- **Skills (`skills/`)**: Discovered natively by OMP. Skills contain procedural guidance and playbooks.
- **Specialist agents (`agents/`)**: [architect](../agents/architect.md) uses the architecture skill and lists its native model preferences. [comment-sicko](../agents/comment-sicko.md) audits comments. Project and user agent definitions take native precedence.
- **Rules (`rules/`)**: See [default session rules](#default-session-rules) and [additional review criteria](#additional-review-criteria).
- **Model roles and execution**: Native `modelRoles`, `task.agentModelOverrides`, permissions, delegation, reasoning, fallback, and session lifecycle remain authoritative. stack does not maintain a second runtime or parallel model sheet.
- **Shared workflow guidance**: `skill:arasan01-mode` owns scope, stopping and evidence instructions. Playbook delegates read its [worker brief](../skills/arasan01-mode/worker.md). Native settings and the accepted brief determine agents, models and permissions.

## Default session rules

OMP adds the [personality rule](../rules/personality.md) and the [tool routing rule](../rules/tool-routing.md) to the main session and its `task` subagents. The personality rule sets Japanese communication and working conventions. The tool routing rule selects dedicated tools for file and data operations and tells agents to switch tools when `bash` returns `Blocked:`. It does not change `bashInterceptor`.

The [arasan01-mode rule](../rules/arasan01-mode.md) requires `skill:arasan01-mode` only in the `main` system prompt. Subagents do not receive this rule. They can still use `skill:arasan01-mode` when their assignment calls for it.

The rule named `personality` is separate from the OMP setting of the same name. stack does not change `APPEND_SYSTEM.md`.

## Additional review criteria

The bundled [nuclear review rule](../rules/nuclear-review.md) uses `alwaysApply: true` and `agents: [reviewer]`. OMP injects its instructions into the `reviewer` system prompt, including reviewers launched by `/review` and direct task calls. Main sessions and other agent names do not receive this rule.

The rule asks the reviewer to read `skill://nuclear-code-quality-review`; the URI is not an automatic expansion of the skill body. Native skill discovery and same-name overrides remain authoritative. Existing reviewer definitions, models and tools are not replaced. The added criteria cover structural and maintainability regressions and concrete simplification opportunities, while preserving assigned scope, diff evidence, read-only execution and structured output. The skill's standalone report-file workflow does not apply.

[OMP rule controls](../skills/arasan01-help/references/setup.md#omp-のルールと依存ツール) cover individual rules and discovery as a whole.

See [verification](verification.md#check-changed-skill-behavior) for the loading and isolation checks. Prompt inspection proves rule delivery, not that a model followed the rubric or found every issue.

## Configuration and dependencies

The README setup keeps the current profile's settings. The [optional OMP configuration procedure](../skills/arasan01-help/references/setup.md#omp-に環境全体のセットアップと更新を依頼する) requires separate approval before replacing the profile's configuration with [arasan01's settings](../config.yml).

Dependencies vary by workflow:

| Dependency | When you need it |
| --- | --- |
| Authenticated GitHub CLI, `gh` | PR monitoring and shipping. |
| Bun | Bundled `watch-pr` scripts under `skills/arasan01-mode/scripts`. |
| everystate | `skill:statechart` TLA+ model checking. CI and the mise fallback use everystate 0.4.8. |
| Lean 4 and Lake | [`skill:statechart`](../skills/statechart/SKILL.md) proof charts use Lean v4.34.1. |

## Maintenance

### Repository layout

```text
package.json                 OMP package manifest
plugin.json                  Agent Plugins 1.0.0 manifest
.agents/plugins/marketplace.json  Codex marketplace pointing to the root
hooks/                       Codex session hook
VERSION                      Canonical version file
skills/                      Shared skills, principles, playbooks, and scripts
agents/                      Semantic specialist agent definitions
rules/                       Always-on and agent-scoped prompt guidance
tools/                       Package validator and verification smoke runners
tests/                       Unit, invariant, and validation test suites
docs/                        Documentation and verification guidance
assets/                      Diagrams and package icons
```

### Checks and verification

[Verification](verification.md) distinguishes package checks, Codex host checks, and live OMP scenarios.
