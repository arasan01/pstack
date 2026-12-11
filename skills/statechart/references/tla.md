# TLA+ workflow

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
