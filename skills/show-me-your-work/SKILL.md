---
name: show-me-your-work
description: "Keep a reviewable decision trail for long-running or unattended work: a TSV log with one row per decision (what, why, evidence, result). Local by default; commit it when a reviewer needs the trail to trust the result. Use for /show-me-your-work, autonomous or multi-phase runs, or work a human reviews after stepping away."
---

# Show me your work

Keep one decision log.

## The format

Use one TSV file with one row per decision. Keep each cell on one line. Cite evidence by reference rather than describing it in the cell.

To start a log, copy the header row from `references/decision-log-template.tsv`. The log has these columns:

- **ts.** An ISO 8601 timestamp.
- **phase.** The phase or workstream.
- **decision.** What you chose or did, in one line.
- **why.** Why you made the decision. If a principle guided you, explain how in plain words instead of naming only the principle.
- **evidence.** A reference that supports the entry, such as a commit SHA, PR number, `file:line`, or a path to an artifact, trace, or screenshot. Do not write a paragraph.
- **result.** The outcome or state of the check. Examples: `tests green`, `reverted`, `pixel-diff 0`, `INCONCLUSIVE`, `open`.

For example:

```
ts	phase	decision	why	evidence	result
2026-05-24T09:02:00Z	frame	counted the work first, about 100 components and roughly 75 hours	wanted to know the size before starting a long run	commit 3a9f1c2	found 5 things to sort out before starting
2026-05-24T09:40:00Z	harness	took screenshots of the old version before changing anything	so we can compare old against new and catch any visual change	scripts/snapshot.sh, baseline/	saved 120 reference screenshots
2026-05-24T11:15:00Z	widget	moved the widget styles over without changing how it looks	keep the change small and the result identical	commit 7c21e0a, pixel-diff 0	looks identical, tests pass
2026-05-24T12:30:00Z	widget	threw out a helper's work because its screenshots were blank	checked the real files instead of trusting its summary	worktree reset	reverted, tightened the instructions for next time
```

## Logging a row

Write each entry as you would explain the decision to a teammate. Name the action and use plain words. Apply the **unslop** skill to log text too.

Use `scripts/log.sh <logfile> <phase> <decision> <why> <evidence> <result>` to add a row. The script fills in `ts`, writes the header on first use, strips stray tabs and newlines, and prefixes any cell that starts with `=`, `+`, `-`, `@`, or `"` with a single quote. You can also append a row with `printf`. If the cells contain generated or user-supplied text, watch for the same characters.

Log decisions and checkpoints, not every action. Record which approach you chose, completed units and their verification results, changes of approach or reverts and their causes, blockers you found, and checks you fixed. For a run with a repeated loop, log one row per iteration. Skip minor or self-evident actions.

A run is one agent conversation, including later turns and any summary of the conversation. A pickup, a replacement agent, or a new chat starts a new run. If a run adds to a log with existing rows, use phase `start` for the first row you add. Also use `start` for the first row you add after another run's `start` row. If you return to the log in a later turn, read the last rows before you append anything to see whether another run has written to it. In the `start` row, give the `ts` range of the preceding rows you did not write in this run. In its evidence cell, identify the current run, for example by its agent ID. Do not use phase `start` for any other purpose.

## Where it lives

By default, keep the log out of Git. Use `decisions.tsv` in the working directory, or `.audit/<task-slug>.tsv` when several efforts run at once.

Commit it only when the work is ambitious enough that a reviewer needs the trail to trust the result.

## Rules

- Only append rows. If a decision was wrong, add a row that supersedes it. Never edit or delete an existing row.
- Prefer evidence from committed scripts over evidence from one-off scripts, per the **encode-lessons-in-structure** principle skill.

## Audit the log against the transcript

At the end of the run, audit the log before handing back the work. Read the transcript for this run in OMP's workspace sessions directory (`~/.omp/agent/sessions/<encoded-cwd>/`). Do not glob across unrelated session directories. Compare the rows for this run with the transcript. Each set of rows for this run starts at one of its `start` rows, or at the first row if this run created the log. It ends before the next `start` row from another run, or at the end of the log. Check the following:

- Confirm that each row records a real decision or action.
- Follow each row's evidence reference and confirm that it supports the claim.
- Add any missing choice, change of direction, or abandoned approach that shaped the work.

Do not edit or remove rows during the audit, even if the recorded event did not happen. If a row records neither a real decision nor a real action, or if its claim or evidence is wrong, add a row that supersedes it. State what happened and cite evidence the reader can open. Audit only the rows for this run. If work in this run shows that another run's row is wrong, supersede it as you would any other incorrect row.

## Cross-model review of the trail

Before handing back the work, use a read-only subagent from a different model family when native policy permits. Prefer a different vendor if the configured selection offers one. Have the reviewer read the log and transcript without redoing the work. Report the gap if no eligible reviewer can run. Self-review does not count. Ask the reviewer to flag the following:

- Decisions with weak or missing evidence.
- Verification steps the transcript shows were skipped, or that the agent claimed without proof.
- Risky choices, such as choosing too soon, expanding the scope, or fixing a symptom instead of its cause.
- Gaps the user might miss on a first read.

End with an "Attention" section. Identify the actual reviewer model (`reviewed by <model>`) or explain why the review could not run. Link each flag to a row or a point in the transcript. Say "No flags" only if the review ran.

## Reviewing the trail

Read the log in order and follow the evidence references to spot-check entries. GitHub displays a committed TSV file as a table. To display the table in a terminal, run `column -s$'\t' -t decisions.tsv`.

## Composing this skill

If another skill needs a decision log, refer to this skill by name and use its format. Do not restate the columns.
