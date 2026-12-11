---
name: statechart
description: "Check a TLA+ model with everystate or explain a Lean 4 proof, and draw the result as Mermaid. Show shortest bug paths for TLA+, and lemma dependencies, proof steps, gaps, failing steps, unchecked native code, and custom axioms for Lean 4. Use for skill:statechart or to show a bug as a path through states."
---

# Statechart

Draw how a TLA+ system moves between states or how a Lean 4 proof works. Use words the reader understands so they can decide whether the behavior or proof matches what they expect.

## Run

Before running, read the [TLA+ workflow](references/tla.md) for models or the [Lean 4 workflow](references/lean.md) for proofs. Return here to show the chart and hand off the result.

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

## Show the chart

Show `chart.mmd` for TLA+, or `lemmas.mmd` first and `proof.mmd` when the reader needs the tactic breakdown for Lean 4. Show Mermaid text in `mermaid` code blocks.

The full TLA+ chart is limited to 500 states, as counted by the checker on the config as written. Above 500 states, the command draws only bug paths. If no rule breaks above that limit, it writes no `chart.mmd`. The command still checks the rules, and `report.md` gives the state count and any bug paths. Shrink the model to draw the whole graph.

When the reader asks for an image or the chart is too large to read as text, [render it with Pele](references/render.md). Use another renderer only if the reader asks for it.

## Hand off

Give the reader each chart you show, its Mermaid text, and the command to regenerate the files into a new `--out` folder.

- For TLA+, name the config, bounds, exclusions, unchecked rules, and steps hidden by `--view`. Explain each broken rule in the reader's words. Give its numbered path from `report.md` or point to the corresponding checker log if the report omits the path. If there is no `chart.mmd`, give the result and state count instead.
- For Lean 4, lead with `lemmas.mmd` and offer `proof.mmd` when available. Give the target statement, verdict, and each unproven path from `report.md`. Distinguish a missing proof from reliance on a custom axiom or native computation. None of these findings alone refutes the theorem. Note any supporting lemmas that `--view` hides.

When a TLA+ model describes code, replay each bug path against the real code as a test or live reproduction, one step per action. If you cannot reproduce the bug, check where the model and code diverge before treating the path as a real bug.
