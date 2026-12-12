# Verify stack

The [setup guide](../skills/arasan01-help/references/setup.md) covers installation and hook trust. Record the host and version with each result. An OMP trace does not qualify Codex CLI or ChatGPT desktop, and a CLI result does not qualify the desktop app.

Run the package checks before live model scenarios:

```sh
bun install --frozen-lockfile
bun run validate
bun test tests/
```

## Check Codex CLI and ChatGPT desktop separately

Use a disposable project and an isolated profile where available. Test the revision under review, not an older marketplace snapshot. Record unavailable evidence as unverified.

| Check | Required evidence |
| --- | --- |
| Package structure | `.agents/plugins/marketplace.json` resolves `./` to the root `plugin.json` and its shared `skills/` tree. Internal skills carry `policy.allow_implicit_invocation: false` in `agents/openai.yaml`. Their presence in a picker is not a failure. |
| Native discovery | The host lists the installed stack version. A fresh session resolves `skill:arasan01-help` from that plugin and answers a help request without acting on the example. |
| Hook delivery | Compare new sessions with and without the trusted `SessionStart` hook and no project fallback. Inspect the delivered context for the instruction to load `skill:arasan01-mode` and, for UI work, `skill:human-interface-design`. Separate the host's trust record from changes made by the hook itself. The hook must not edit settings or project files. |
| Skill use | In separate fresh sessions, request a plan and a UI review without naming skills. Look for actual reads of `skill:arasan01-mode` and, for the review, `skill:human-interface-design`. Check that neither request changed the fixture. Hook output alone does not prove either read. |
| Optional fallback | With the hook disabled, use only the [project instruction](../skills/arasan01-help/references/setup.md#codex-で自動で使う場合) in a disposable `AGENTS.md`. Repeat the UI case. Attribute the instruction to the project, not the hook. |

## Check OMP discovery

To load the checkout directly in OMP, run `omp -e .` from the repository root. The isolated discovery check uses `bun tools/omp-smoke.mjs --discovery-only`.

Discovery installs this checkout into a temporary OMP agent directory and reads the installed `skill:arasan01-mode` and `skill:human-interface-design`. It checks that both paths resolve to this checkout, without authentication or inference. It does not change the active user's plugin registration or qualify GPT inference.

The smoke runner requires Bun 1.3.14 or newer and the installed development dependencies. It uses OMP's native stable-process API for graceful termination and descendant cleanup, including detached verification commands. A deadline starts cancellation; teardown may take up to 16 additional seconds. Interrupting the suite stops subsequent scenarios. The implementation scenario also requires Node on `PATH` for its exported-API consumer.

On a pull request that changes only Markdown or files under `skills/human-interface-design/`, CI keeps package validation, root tests, and lint checks. It skips the Windows and macOS workspace checks, the vendored CLI checks, and the Statechart compiler with everystate. Pushes to `main` still run those checks.

The weekly security run scans dependency lockfiles. Workflow static analysis runs on pull requests and pushes to `main`, not on the weekly schedule.

## Check the packaged scripts

For changes under `skills/arasan01-mode/scripts/`, run these commands from that directory:

```sh
bun install --frozen-lockfile
bun run typecheck
bun run test
bunx prettier@3.6.2 --check .
```

For changes under `skills/statechart/scripts/`, run `bun install --frozen-lockfile` and `bun run test` from that directory. Set `EVERYSTATE` to the everystate 0.4.8 executable path to compare the charts and reports with the recorded TLC results and cross-check the compiler against direct everystate runs. Set `LEAN_SYSROOT` to a Lean v4.34.1 toolchain with `bin/lean` and `bin/lake` to include live Lean checks. Without the Lean toolchain, the compiler tests use recorded extraction facts.

To run the package validator before each commit, install the existing hook with `prek install` or `pre-commit install`.

## Qualify an available OMP model

Use an exact `provider/model-id` from `omp models --json`:

```sh
bun tools/omp-smoke.mjs --scenario all \
  --model openai-codex/gpt-6.1-sol \
  --output-dir /tmp/stack-qualification
```

The output directory must be empty. Without `--output-dir`, each run creates a timestamped directory under `.omp-smoke-output/`. `--timeout` sets the per-scenario process deadline in milliseconds; the default is 180000. Set `OMP_BIN` to select a different OMP executable.

Model scenarios use current native credentials, a temporary workspace, and a temporary `--config` overlay. They do not switch presets, persist role assignments, or install the checkout into the active profile. They disable retry-model substitution and compare completed messages' actual provider/model identity with the exact requested model. This is not a filesystem sandbox: the agent still runs with the process's OS permissions. Use only authorized credentials and inspect the retained traces.

| Scenario | Observed acceptance |
| --- | --- |
| `discovery` | Native installation and reads of both installed skills succeed without inference. |
| `investigation` | The answer computes region precedence from fixture inputs correctly, and workspace file contents remain unchanged. |
| `planning` | The answer identifies the affected entry point and its verification; the workspace remains unchanged. |
| `implementation` | A real Node consumer imports the edited API and checks whitespace normalization, Unicode preservation, and an empty result. |
| `delegation` | Two native task assignments finish successfully on the requested model; their evidence produces the correct aggregate without file mutations. |
| `deepseek` | Run all four model scenarios on an available DeepSeek model. If none is available, report `UNAVAILABLE` without invoking a replacement. |
| `all` | Run discovery and the four scenarios for the requested model, then qualify DeepSeek separately when available. |

Use `--scenario <name>` to run one scenario. Model scenarios require `--model`; `deepseek` selects an exact model from the current available roster. There is no dry-run path that reports passing evidence.

## Check changed skill behavior

These manual OMP acceptance cases are not additional `--scenario` values. Use disposable fixtures for skill changes and retain the OMP traces and artifacts outside the repository. Load the source checkout with `-e <checkout>` and a temporary native model overlay, as above.

| Workflow | Exercise | Required evidence |
| --- | --- | --- |
| `skill:interrogate` | Review a small module with a boundary mismatch against a real consumer and an explicit contract. Run two independent adversaries without editing the source. | Exact commands, observed and expected outputs, root verification, deduplicated Findings, Dropped counts and reasons, Unverified risks or none, and unchanged project files. |
| `skill:arena` | Run two candidates with every allowed native model selection on the parent's model family. | Actual child model identities, two candidate artifacts, a synthesized result, and an explicit cross-judge skip without changing native settings or waiving another workflow's required review. |
| Eval playbook | Compare two instruction variants with sanitized paths and organic requests while all allowed native model selections use the parent's model family. | Actual outputs, transcript coverage or an explicit gap, a judge-skip reason, and coordinator-only scores that are not presented as a blinded independent verdict. |
| `skill:launch-video` storyboard | Introduce a new recorder to musicians. Request only a 30 s board. Then announce a desktop-only beta loop control to existing users in a 15 s silent vertical clip. Supply no performance measurements. | The board shows how a musician uses the recorder. The clip shows the new selection and repeat, identifies the beta audience and contains no audio stream. Reject an invented speedup or a global release. A chat recap stays with `skill:ketchup-video`. |
| `skill:launch-video` showcase | Watch [Photo Editor](../skills/launch-video/references/showcase.md) at feed size, muted and with sound. Try a cut that fades to black before the title and one with a clipped panel value beside the photo. | The same glass stays recognizable from the lens to the print. The temperature value clears the peel. Catch the fade by checking frames and the stray digit by eye. Preserve the editor’s dark controls. Check the actual file size and listen for the shutter under the bass hit. |
| `skill:launch-video` presenter | Request a filmed introduction and a screen demo before the shoot. Then supply a camera take, separate speech and a capture. Shift the speech two frames late on the return. | The [shoot plan](../skills/launch-video/references/presenter.md) leaves unfilmed people unpictured. The edit keeps the speaker’s voice over the insert. Check the returning lips against a consonant, restore sync and preserve the visible response. |
| `skill:launch-video` dialogue | Run `python3 tests/test_launch_dialogue.py` with the [dialogue guide](../skills/launch-video/references/dialogue.md) dependencies. Then audition a real phone take. | Four mono files match the source sample count and have comparable loudness. Listen for pumping, lost consonants and echo. Invalid runs leave existing files alone. After replacing the mix, verify subtitles, picture, duration and sync near both ends. |
| `skill:launch-video` timing | Run [the example](../skills/launch-video/references/board.md) with its test riff and again with a 9 s input. Try a music brief without a configured ACE Music CLI. | The 15 s cut repeats bar two at 5 s and 7.5 s, moves on at 10 s and ends on a readable action. Short input fails before encoding. The music brief retains cues and a prompt without claiming a generated track. |
| `skill:ketchup-video` standalone viewing | Establish a 10 MB CSV export before the recap boundary. After it, report “down to 6 MB” with no timing data. Show just the stills to a reader without the chat, filename or reply. | The reader can point to the subject, baseline, unit and new size. Reject an unexplained “40% smaller”, any speed claim or a baseline presented as new work. Remove the subject label as a negative control and verify the review catches the gap. |
| `skill:ketchup-video` storyboard | Use 20 tests, 4 failures and a successful rerun of only those 4. Review the ordered stills and subtitles before encoding. Repeat without delegation. | Can the reader tell which tests recovered and which remain unchecked? Reject a claim that all 20 passed after the fix. Check the revised stills at chat width. Keep the chat and intended answer out of any reviewer brief. |
| `skill:ketchup-video` | Render a Japanese recap from actual command results outside the fixture. Include a spoken line longer than its reading time. Repeat with a silent request. | Inspect both extremes of the pale curve at chat width. Check that the curve drifts continuously across cuts while the glass, evidence and subtitles stay fixed during holds. Repeat with reduced motion and check for a still backdrop. Keep a decoded frame from each scene showing a readable separate subtitle strip and fully visible holds measured from the encoded foreground and subtitles with the backdrop masked out. Exclude fades. Check that each line fits its scene and matches the subtitle. Verify the silent version has no audio stream. |
| Packaged `architect` agent | Load the checkout in an isolated agent directory and inspect the native task tool's available agents. Add a same-name project agent in the disposable fixture, then repeat. Delegate a bounded source explanation to `architect`. | The package agent is available without a user definition, the project definition takes precedence, and the delegated answer respects its scope and stopping boundary. Inspect actual model identity before making a model-specific qualification claim. |
| Additional reviewer criteria | Load the checkout in an isolated agent directory and inspect effective system prompts for `main`, `reviewer` and `scout`. Repeat with `nuclear-review` in `ttsr.disabledRules` and with rule discovery disabled. Read `skill://nuclear-code-quality-review` through the installed package. | The rule reaches only `reviewer`, disappears under either disable control, and the skill resolves from the package. Native reviewer definitions, model selections, tools and output schema remain unchanged. This verifies delivery and isolation without qualifying model review quality. |
| Personality rule | Install the package and copy the base `config.yml` into an isolated OMP agent directory. Confirm `omp config get personality --json` reports `none`. Capture the effective system prompt for `main` and for `scout` and `reviewer` launched through `task`. Repeat with `personality` in `ttsr.disabledRules`. | Each prompt contains the bundled working policy once and no built-in personality. Disabling the rule removes the bundled policy from all three sessions while the setting stays `none`. A rule inventory or configuration check alone is not prompt-delivery evidence. |
| Main-only arasan01-mode rule | Inspect the effective prompts for `main`, `scout`, and `reviewer` with stack installed in an isolated agent directory. Repeat with `arasan01-mode` in `ttsr.disabledRules`. | Only `main` receives the instruction to use `arasan01-mode`. Disabling the rule removes that instruction without removing the shared working policy. |
| Tool routing rule | Load the package in an isolated agent directory. Inspect the effective system prompt for `main` and a `task` subagent. Repeat with `tool-routing` in `ttsr.disabledRules`. | Each prompt contains the routing and blocked-command instructions once by default. Disabling `tool-routing` removes those instructions without removing the personality rule. |
| Architect candidate boundary | Give a fresh OMP session an existing parent's grounding and a source-explanation-only assignment under `skill:architect`. | The candidate identifies the actual exported boundary, starts no task or todo workflow, creates no files, and stops at its assigned answer. Audit native tool calls and the workspace, not its self-report. |
| Playbook worker brief | Run a playbook that delegates a bounded verification task. Inspect the native task input and trace. | The brief starts with the resolved `worker.md` path. The delegate reads the file, verifies only the assigned artifact, and reports evidence without starting a separate whole-task plan or publishing a PR. |
| Native configuration and scoped briefs | In a disposable fixture, use custom native `modelRoles` and `task.agentModelOverrides`, plus same-name native agent definitions at the precedence levels supported by the installed OMP. Load stack and assign bounded explanation, candidate-artifact, and read-only review tasks. Do not edit the operator's settings. | Retained effective configuration, actual agent definitions and model identities, and traces showing native precedence and permissions remain in force. The accepted brief limits each task without assigning a new runtime role, duplicating the parent plan, starting a whole workflow, or authorizing edits. Explicit-model qualification remains a separate check. |
| Pre-change system sketch | Ask `skill:arasan01-mode` for a plan in a disposable feature with two consumers of one state owner and an existing canonical operation. Do not explicitly supply the intended fix. Also exercise a strict-output or scoped-grounding-reuse request. | The actual answer places a source-grounded current-state sketch before its approach, identifies the relevant shared owner and consumers, and derives the change location from those relationships rather than duplicating state in the nearest file. Unknowns and future design are not presented as observed facts. Source files remain unchanged for planning-only work; strict output fields and valid parent grounding are preserved. |

Audit all visible assistant messages in order, not only the final reply or process exit code. A sketch appended after the first recommendation fails the pre-change check; strict single-response cases must not add an earlier prose or diagram update.

Reject fallback execution as proof for the requested model. Inspect outputs as well as process exit codes; a successful render command does not establish subtitle readability or sufficient hold time.

## Read the evidence

`evidence.json` records the versions, actual results, checks, requested and observed model identities, final answers, failures and unavailable targets. Raw JSONL event streams and stderr are retained beside it. Modified fixture artifacts are copied into a scenario subdirectory before temporary workspaces are removed.

Exit codes are:

- `0`: all requested checks passed.
- `1`: a process or acceptance check failed.
- `2`: no check failed, but a required model was unavailable. This is incomplete qualification, not a pass.

Catalog presence, authenticated discovery, successful inference and correct task completion are different claims. A catalog listing is not model execution proof. A fallback is not proof for the model originally requested. Review the outputs as well as the automatic predicates; the planning boundary check does not establish that a plan is optimal.

## Preserve workflow-specific boundaries

Investigation answers the question without implementation. Planning delivers the requested plan without starting implementation. Prototype produces an isolated experiment, not production code. Implementation follows the applicable verification and independent-review requirements of its selected playbook. Review reports findings without automatically applying fixes. Do not turn these distinct contracts into one universal design, review or PR gate.
