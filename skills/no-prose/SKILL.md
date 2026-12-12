---
name: no-prose
description: "Use for skill:no-prose. Audit agent instructions, replace enforceable rules with checks, and compare runs with and without the remaining text before pruning it."
---

# No prose

Start with the files or directories the user names. Otherwise, audit the repository. For an audit-only request, report findings and proposed checks without editing files or launching trials. Only change instructions or install checks when the user authorizes those edits. An evaluation request alone ends with the results and recommendation.

## Classify each instruction

Inventory the Markdown agents use, including `AGENTS.md`, `CLAUDE.md`, project rules and skills, architecture notes, and specs. Include project-specific locations such as `.omp/`, `.agents/`, and `.cursor/`. For multiple files, record bytes per file and in total before and after edits.

Read `skill:principle-encode-lessons-in-structure`. A single paragraph can contain all three kinds of instruction:

- **Already enforced.** Locate the code, type, script, or check that guarantees the claim. Remove only the restatement.
- **Enforceable.** Prefer a type or API that rules out the mistake. Otherwise add a lint that names the fix or a behavioral test. Show that a real violation fails and the valid case passes before removing the instruction.
- **Requires judgment.** Keep instructions needed on every task in the root file. Put task-specific guidance in an on-demand skill or a rule scoped to the relevant paths.

Keep operational, runtime, security, and policy constraints until you verify equivalent enforcement. Neither a proposed check nor a higher score replaces a safeguard. Preserve material written for human readers.

If nothing remains to compare, or a short file contains only indispensable safeguards, report the changes and stop.

## Measure what the remaining text changes

Follow the [Eval playbook](../arasan01-mode/playbooks/eval.md). Choose one or two real repository tasks with objective criteria and automated probes. Decide what to remove before seeing results. For example, keep the longer version only if its median improves by at least two points without a probe regression.

For each task, run three fresh, isolated trials per condition. Start from the same clean revision and vary only the instructions under study. Keep required safeguards in every condition.

| Condition | Instructions available |
| --- | --- |
| A | All current instructions, docs, and skills |
| B | Domain guidance only |
| C | Minimal root instructions, no optional skills or docs |

Check the transcripts for files opened, instructions injected at startup, and leaks between runs. Grade only anonymized diffs and built artifacts. Run the probes and use an authorized independent judge from another vendor for blinded comparisons in both orders. If isolation, evidence, or required judging is unavailable, report the gap and leave the disputed text in place.

## Apply the decision

Report each condition's median, spread, and probe pass rate. Include byte counts for multi-file edits. List unopened docs and skills, leaks, and examples where extra guidance helped or hurt.

Apply the rule to the text actually compared. A difference between bundles cannot identify which individual file mattered. Isolate that file before deciding. Turn recurring failures into checks rather than adding another reminder.
