---
name: show-me-your-work
description: "Keep a local TSV log of decisions, reasons, evidence, and results. Use for skill:show-me-your-work, long-running, autonomous, or multi-phase work, or work a human reviews after stepping away."
---

# Show me your work

Keep one decision log for the task. If the user asks to inspect an existing trail, follow [Reviewing the trail](#reviewing-the-trail) without appending rows.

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
2026-05-24T09:40:00Z	widget	saved the original widget at both widths	the compact view uses a different layout	OMP run 1, baseline/wide.png, baseline/compact.png	saved both captures
2026-05-24T11:15:00Z	widget	held the style change for review	the wide view matched but the compact capture was blank	diff/wide.json, candidate/compact.png	INCONCLUSIVE
2026-05-24T12:30:00Z	widget	repeated the compact comparison after the widget loaded	the first capture preceded the data response	trace/load.json, diff/compact.json	found a clipped label
```

## Logging a row

Write each entry as you would explain the decision to a teammate. Name the action and use plain words. Apply `skill:unslop` to log text too.

Use `scripts/log.sh <logfile> <phase> <decision> <why> <evidence> <result>` to add a row. The script fills in `ts`, writes the header on first use, replaces tabs and line breaks with spaces, and prefixes cells starting with `=`, `+`, `-`, `@`, or `"` with a single quote. Pass each value as a separate quoted argument. If you append with `printf` where permitted, apply the same protections.

Log decisions and checkpoints, not every action. Record which approach you chose, completed units and their verification results, changes of approach or reverts and their causes, blockers you found, and checks you fixed. For a run with a repeated loop, log one row per iteration. Skip minor or self-evident actions.

A run is one agent conversation, including later turns and any summary of the conversation. A pickup, a replacement agent, a new chat, or a switch between OMP and Codex starts a new run. In the first evidence cell for a new log, include the host and a nonprivate run label alongside the evidence.

If a run adds to a log with existing rows, use phase `start` for the first row you add. Also use `start` for the first row you add after another run's `start` row. If you return to the log in a later turn, read the last rows before you append anything to see whether another run has written to it. In the `start` row, give the `ts` range of the preceding rows you did not write in this run. Identify the current host and run in its evidence cell. Do not use phase `start` for any other purpose.

## Where it lives

By default, keep the log out of Git. Use `decisions.tsv` in the working directory, or `.audit/<task-slug>.tsv` when several efforts run at once.

Check that the path belongs to this task before appending. If a file belongs to another task, choose a separate path. Keep secrets, raw conversations, and private data out of cells and filenames. Commit the log only when authorized and a reviewer needs it to assess the result. Make sure that reviewer can open the evidence you cite.

## Rules

- Only append rows. If a decision was wrong, add a row that supersedes it. Never edit or delete an existing row.
- Prefer evidence from committed scripts over evidence from one-off scripts, per `skill:principle-encode-lessons-in-structure`.

## Audit the log against the transcript

Before handoff, compare this run's rows with its conversation and tool results. If a summary omits a check, request the relevant turns and full results through authorized tools.

- For OMP, use `history://<id>` or `archive.transcript` in `eval` with the current session ID when available.
- For Codex desktop or CLI, use the visible conversation and any thread or tool results the host exposes for this run.

When a task spans both hosts, use authorized records from either host to check a handoff. Distinguish prior evidence from checks performed in this run. Do not expand the audit to other runs or workspaces. Never guess history paths, scan private stores, parse session JSONL, or copy raw conversations between hosts.

Start at each of this run's `start` rows, or the first row if this run created the log. Stop each range before another run's `start` row or at the end of the log. Check the following:

- Confirm that each row records a real decision or action.
- Follow each row's evidence reference and confirm that it supports the claim.
- Add any missing choice, change of direction, or abandoned approach that shaped the work.

After an interruption, check the last row and the actual artifact before repeating an action. If the transcript ends at a command, record the result as `open` until you can establish its outcome. If the transcript is unavailable, audit accessible evidence and report which rows lack transcript coverage. Do not reconstruct motives from the final diff.

Do not edit or remove rows during the audit, even if the recorded event did not happen. If a row records neither a real decision nor a real action, or if its claim or evidence is wrong, add a row that supersedes it. State what happened and cite evidence the reader can open. Audit only the rows for this run. If work in this run shows that another run's row is wrong, supersede it as you would any other incorrect row.

## Cross-model review of the trail

Before handing back the work, use a read-only subagent from a different model family when native policy and data permissions permit. Prefer a different vendor only if authorized. Have the reviewer inspect the log and permitted transcript evidence in place without redoing the work. Do not send private data to another service. Report the gap if no eligible reviewer can run. Self-review does not count. Ask the reviewer to flag the following:

- Decisions with weak or missing evidence.
- Verification steps the transcript shows were skipped, or that the agent claimed without proof.
- Risky choices, such as choosing too soon, expanding the scope, or fixing a symptom instead of its cause.
- Gaps the user might miss on a first read.

Give the log path and end with an "Attention" section. Identify the actual reviewer model (`reviewed by <model>`) or explain why the review could not run. Link each flag to a row or a point in the transcript. Say "No flags" only if the review ran and found none. Disclose any coverage gaps.

## Reviewing the trail

Read the log in order and follow the evidence references to spot-check entries. For a requested review across runs, use both OMP and Codex records where supported and authorized. Attribute each finding to its run and report missing coverage by host. GitHub displays a committed TSV file as a table. To display the table in a terminal, run `column -s$'\t' -t decisions.tsv`.

## Composing this skill

If another skill needs a decision log, refer to this skill by name and use its format. Do not restate the columns.
