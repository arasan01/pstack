---
name: statechart
description: "Check a TLA+ model with everystate or explain a Lean 4 proof, and draw the result as Mermaid. Show shortest bug paths for TLA+, and lemma dependencies, proof steps, gaps, failing steps, unchecked native code, and custom axioms for Lean 4. Use for /skill:statechart or to show a bug as a path through states."
---

# Statechart

Draw how a TLA+ system moves between states or how a Lean 4 proof works. Use words the reader understands so they can decide whether the behavior or proof matches what they expect.

## Run

Replace `<skill dir>` with the installed skill's directory. On macOS or Linux, the launcher picks Node 22.18 to 22.x, Node 23.6 or later, Bun 1.1.5 or later, or Deno 2.0 or later from `PATH`. Pass a `.lean` file as the first positional argument for Lean 4 mode. Otherwise, pass a `.tla` file.

The commands below show syntax. Replace file names and omit the brackets around optional arguments. Use a new or empty output folder outside the repository for each run. On native Windows, choose a folder that does not exist and run `statechart.ts` directly with Bun or Node.

Run only trusted inputs and dependencies when the request authorizes execution. Lean elaboration, Lake setup, and `--view` modules can run code. A scratch directory keeps output out of the repository. It does not isolate execution. For a read-only explanation of untrusted input, inspect the source without running the compiler or view.

### TLA+ models

For an existing model, use its spec, dependencies, and config unchanged for the first run. Pass `--out` to keep output outside the repository. For a new model, write the spec and config in a scratch folder. On macOS or Linux, run:

```sh
"<skill dir>/scripts/statechart" SPEC.tla [--config FILE] [--view FILE] [--out DIR]
```

On native Windows, use one of these commands:

```powershell
bun "<skill dir>/scripts/statechart.ts" SPEC.tla [--config FILE] [--view FILE] [--out DIR]
node --disable-warning=ExperimentalWarning "<skill dir>/scripts/statechart.ts" SPEC.tla [--config FILE] [--view FILE] [--out DIR]
```

Without `--config`, the command uses `SPEC.cfg` beside the spec. Without `--out`, it writes to `SPEC-chart` beside the spec. Use `--tactics` only with Lean 4. The command exits `2` if you pass it with a TLA+ input.

The command uses everystate for TLA+ model checking and emits TLC-compatible logs. Set `EVERYSTATE` to an executable path or put `everystate` on `PATH`. On macOS and Linux with x64 or ARM64, the command can download the pinned everystate 0.4.8 release with mise when no executable is available.

### Lean 4 proofs

Use a `.lean` file pinned to Lean `v4.34.1` or a standalone `.lean` file with no `lean-toolchain`. On macOS or Linux, run:

```sh
"<skill dir>/scripts/statechart" FILE.lean THEOREM [--view FILE] [--tactics] [--out DIR]
```

On native Windows, use one of these commands:

```powershell
bun "<skill dir>/scripts/statechart.ts" FILE.lean THEOREM [--view FILE] [--tactics] [--out DIR]
node --disable-warning=ExperimentalWarning "<skill dir>/scripts/statechart.ts" FILE.lean THEOREM [--view FILE] [--tactics] [--out DIR]
```

- `THEOREM` takes a full declaration name or a unique dotted suffix in `FILE.lean`. The command exits `2` if the declaration is unsafe or is not a theorem.
- Point `--out` at a scratch folder outside the repo. By default, the command writes to `<short-theorem>-proof` beside `FILE.lean`.
- `--view FILE` labels `lemmas.mmd` and `proof.mmd`. `--tactics` shows raw Lean tactic lines inside `proof.mmd` boxes.
- Use `--config` only with TLA+. The command exits `2` if you pass it with a Lean 4 input.
- The runner checks `LEAN_SYSROOT` first, then `lean` and `lake` on `PATH` from the package root. On macOS and Linux with x64 or ARM64, it can then install the pinned release with mise `http:lean`. On native Windows, provide Lean and Lake through `LEAN_SYSROOT` or `PATH`. The runner rejects any other Lean pin or version.
- For a Lake package, copy the package to a temporary folder first. The runner calls `lake setup-file` in the package, which writes `.lake/` and may create `lake-manifest.json` if the package has no manifest.

## TLA+ workflow

### Write the spec

- Use `INVARIANT` for a condition on each reachable state, such as "at most one worker owns this job." Use `PROPERTY` for a temporal promise, such as "every submitted job eventually finishes." State any fairness assumptions. Do not assume the progress you need to check.
- Include the variables and actions the rule depends on. Check that the triggering state is reachable. Never weaken a rule to make it hold.
- Write `Next` as a disjunction of the actions, such as `YouPressPlay \/ YouPressStop`. If you do not, the checker names every step `Next`.
- A state with no step out breaks `NoDeadlock`, even if it is a valid end state. If an `INVARIANT` or `PROPERTY` already uses that name, the deadlock rule is `CHECK_DEADLOCK`. Add an action to `Next` that changes nothing and applies only to end states, such as `Done == phase \in {"paid", "failed"} /\ UNCHANGED vars`. Label it in `step()`.

### Pick the TLA+ chart

Put the reader's state labels, arrow labels, phases, colors, and title in a `--view FILE` module. Its `state(vars)` export picks the chart shape:

- A string gives a flat chart: `export const state = (v) => (v.paid ? "Paid" : "Paying");`
- An array gives parent states: `export const state = (v) => v.main.split(".");`
- An object gives one parallel region for each key: `export const state = (v) => ({ Playback: v.playback, Volume: v.volume });`

Label each state with what the reader can see or cares about, such as "Paying" or "Lease held, write pending". Keep variable names out of labels. In `vars`, a TLA+ sequence is an object with keys from 1, so `v.pc[1]` is `pc[1]`. A set is an array.

Export `step(action, from, to)` to label arrows. The function takes the TLC action name and the `vars` before and after the step. Describe what the reader sees, such as "you press play" or "the connection fails". Leave code and TLA+ action names out of labels. Give actions the same label when they produce the same chart transition so they share one arrow.

When a step requires a condition, append it in the reader's words in brackets, such as `you press play [while the file loads]`. In a regions chart, omit brackets for other regions. The command adds those conditions, such as `[when Offline]`, and custom brackets replace them. When an unlabeled value decides the target state, name the outcome, such as "the roster read fails".

The view can also export these:

- `group(vars)` returns the name of a phase. Each chart state gets the color of its group. When the model states behind one chart state are in different groups, that state gets no color.
- `colors` maps each group name to `blue`, `orange`, `purple`, `yellow`, `teal`, `tan`, or `pink`.
- `title` is a string that the chart shows at the top.

Make `state()`, `group()`, and `step()` depend only on their arguments. The command calls `state()` and `group()` at most once per model state and `step()` at most once per step. It reuses those answers in the chart and `report.md`.

The chart omits steps whose start and end states have the same label. Split a label when the reader must see such a step.

Aim for 20 arrows or fewer. First use coarser `state()` labels. Merge values that behave alike and drop details the reader does not need, such as a pending call whose return changes nothing. Keep every bug-path state and every mark. Never turn `breaks` into `mayBreak` or merge states that break different rules. If the chart still has too many arrows, return `null` from `step()` for unneeded steps, such as a reset from every state or a step that duplicates another arrow. When you hide steps, follow these rules:

- Keep each chart state reachable by arrows from a start state.
- Keep at least one arrow out of each chart state that has a step out in the model.
- Hide all the steps of an arrow, or none of them. When you hide only some, its condition gets narrower.
- In the hand-off, say which steps the chart hides.

### Read the TLA+ report

Read `report.md` before interpreting the chart. Exit `0` means the configured checks passed for this model. Exit `1` means a rule broke. Report unchecked rules separately. Exit `2` means a command or check error. Exits `130` and `143` indicate interruption. Only exits `0` and `1` produce output files.

For an invariant violation, give the shortest path the report identifies. For a temporal violation, describe any repeating cycle or stuttering step. A finite wait alone does not show that a job never finishes.

- A state gets `breaks` when every model state behind it breaks a rule, and `mayBreak` when only some do. The Legend can list several rules under one mark. In the hand-off, say which state breaks which rule. In a regions chart, a state gets a mark when every combination of region states that includes it can break a rule. When a combination can break a rule and none of its states has a mark, every state in that combination gets a mark.
- The checker explores beyond states that break rules, so the chart can show what happens after a bug. The checker might never finish exploring an unbounded model. Keep constants small or add a `CONSTRAINT`.
- With `VIEW` or `SYMMETRY`, the checker counts equivalent states as one representative. An arrow may point to that representative rather than the state the step reaches. `report.md` notes when it does.
- The checker checks rules on states beyond a `CONSTRAINT` or `ACTION_CONSTRAINT`, but does not explore those states or check them for deadlock. The chart shows an out-of-bound state only when a shortest bug path ends there, and `report.md` gives that path. It also checks rules after a step that `ACTION_CONSTRAINT` excludes, even when another path reaches the next state. The chart shows an excluded step only when a shortest bug path ends with it.
- The command runs everystate with one worker on the original config. After a violation it drops that rule and reruns until no rule breaks. Each rerun stops at 100,000 distinct states. If a rerun hits the limit or errors, `report.md` lists "Rules not checked". The chart leaves those rules unmarked. To investigate, omit known broken rules in a scratch config or shrink the model. Report the new scope separately. The limit module changes variable order, so a `PROPERTY` rerun can find a different counterexample.
- `tlc.out` holds the checker output on the config as written. When the chart omits the bug path for a broken rule, `tlc-RULE.out` holds the output of the run that found it.

## Lean 4 workflow

One run elaborates `FILE.lean` once and writes up to four files:

- `lemmas.mmd` is a theorem dependency chart (`flowchart TD`) with up to 60 nodes. Each node puts a docstring summary, when available, above the short name. The summary ends at a word or clause boundary. The legend says `Arrows mean uses`. Solid edges can pass through compiler auxiliaries. Dotted `via def` edges pass through user definitions, opaque declarations, or inductive types. Thick edges trace shortest unproven paths.
- `proof.mmd` is a proof tree (`flowchart TD`) with up to 40 blocks when the theorem has tactic steps. Boxes omit type and binder preambles and strip repeated parent prefixes like `mp.` from nested splits. The chart translates standard Lean case tags such as `mp`, `mpr`, `inl`, `inr`, `zero`, `succ`, `nil`, `cons`, `true`, and `false` into plain English. Boxes show claims, new local assumptions, invoked lemmas, and outcomes. The outcomes are `Proven`, `Unproven gap (sorry)`, `Failing step`, `Open goal`, and `Depends on unproven gap`. Use `--tactics` to also show raw tactic lines.
- `report.md` gives the audit verdict, shortest unproven paths, full axiom list, lemma statements, untruncated hypotheses and goals, tactic scripts per block, and Lean diagnostics scoped to the target theorem.
- `facts.json` stores the facts extracted by `scripts/lean/Extract.lean` as JSON with `format: 1`.

### Write a Lean 4 view

Use `--view FILE` to add plain-English titles, claim summaries, group names, and branch descriptions. The view can export:

- `title`: a string or `{ lemmas?: string, proof?: string }`.
- `lemma(info)`: returns a string, `{ label, group?, hide? }`, `null` to hide a clean supporting lemma, or `undefined` to keep the default.
- `group(info)`: returns a title to replace the raw module name in a subgraph, `null`, or `undefined`.
- `branch(info)`: returns a string, `{ label, detail? }`, or `undefined`. `info` has a stable `id` such as `"root"` or `"root.0"`, plus `goal`, `newHyps`, `tactics`, `lemmas`, `status`, `caseTag`, `rawCaseTag`, `depth`, `isRoot`, `isLeaf`, and `times`. If folded branches have different goals and `times > 1`, `info.goal` is `""` and `info.newHyps` is empty.
- `caseLabel(tag, info)`: returns an edge label for a split branch or `undefined`.

The chart compiler enforces these rules:

- A view cannot hide the target theorem, a node with `sorry` or a failing step, a custom axiom, a native computation node, or a lemma that depends on an unproven gap or axiom. If a view tries to hide one, the command exits `2`.
- A view cannot change trust classes or turn an unproven branch green. Status classes, red or amber shapes, thick edges, and trust badges come from Lean facts.
- When a view hides a clean supporting lemma, the compiler reconnects dependencies across it and preserves all axioms so `checkAxioms` still agrees with `Lean.collectAxioms`. The chart legend and `report.md` record how many lemmas the view hid.

### Interpret the Lean 4 verdict

- Exit `0` means a closed proof that uses at most `propext`, `Classical.choice`, and `Quot.sound`.
- Exit `1` means an audit finding: `sorry`, a failing step in the target theorem, an open goal, unchecked native code such as `native_decide` or `Lean.ofReduceBool`, or a custom axiom. Read `report.md` for the finding and its path or diagnostic.
- Exit `2` means a command or check error, such as invalid arguments, an invalid `--view` export, an attempt to hide a trust finding, an unsupported Lean pin, a `module` header, a missing or ambiguous theorem, or a `checkAxioms` or `checkTree` invariant failure.
- Exit `130` or `143` means `SIGINT` or `SIGTERM` stopped the run and terminated the worker and its children. The command writes no output files.

Only exits `0` and `1` write output files. Tactic extraction elaborates package code. Use the charts to explain proofs, not to replace a standalone build or an axiom check.

## Show the chart

Show `chart.mmd` for TLA+, or `lemmas.mmd` first and `proof.mmd` when the reader needs the tactic breakdown for Lean 4. Show Mermaid text in `mermaid` code blocks.

The full TLA+ chart is limited to 500 states, as counted by the checker on the config as written. Above 500 states, the command draws only bug paths. If no rule breaks above that limit, it writes no `chart.mmd`. The command still checks the rules, and `report.md` gives the state count and any bug paths. Shrink the model to draw the whole graph.

When the reader asks for an image or the chart is too large to read as text, [render it with Pele](references/render.md). Use another renderer only if the reader asks for it.

## Hand off

Give the reader each chart you show, its Mermaid text, and the command to regenerate the files into a new `--out` folder.

- For TLA+, name the config, bounds, exclusions, unchecked rules, and steps hidden by `--view`. Explain each broken rule in the reader's words. Give its numbered path from `report.md` or point to the corresponding checker log if the report omits the path. If there is no `chart.mmd`, give the result and state count instead.
- For Lean 4, lead with `lemmas.mmd` and offer `proof.mmd` when available. Give the target statement, verdict, and each unproven path from `report.md`. Distinguish a missing proof from reliance on a custom axiom or native computation. None of these findings alone refutes the theorem. Note any supporting lemmas that `--view` hides.

When a TLA+ model describes code, replay each bug path against the real code as a test or live reproduction, one step per action. If you cannot reproduce the bug, check where the model and code diverge before treating the path as a real bug.
