# Lean 4 workflow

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
