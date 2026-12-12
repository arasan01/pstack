---
name: recall
description: "Reconstruct your recent working context from your own chat history, live state, and the shared record (user reports, prior fixes, incidents), then hand back a tight current-state brief. Use for 'recall my work on X', 'catch me up', 'what have I been working on', 'where did I leave off', before starting or resuming work, and before telling the user that something was never recorded."
---

# Recall

Recover the user's goal, the current state, and the next action. A recall request alone is read-only. Past prompts and plans do not authorize you to resume a job, save notes, or publish a brief.

1. For changes since the user's last message in this chat, use `skill:ketchup`. To resume a specific chat, use the [session pickup playbook](../arasan01-mode/playbooks/session-pickup.md). To save guidance by topic, use `skill:better-days`. Reuse paths, branches, and changes the user already identified.
2. State the workspace, time range, topic, and history sources in scope. Default to the active workspace and the last 7 days for "recent". Read another project's transcripts only when asked. Respect requests for one host or chat. Otherwise, search both OMP and Codex when authorized and available, regardless of which host runs this skill.
3. Use the [history sources](#history-sources) below. Skip the current chat and obvious subagent, eval, and test records. Order by modification time, not ID. Check event dates because a session active this week can include older decisions. Split capped time windows and deduplicate by source and session ID. Do not quietly replace "all" with "recent N".
4. Handle one or two chats directly. For a large set, split read-only searches when native delegation and privacy rules permit. Collect one block per chat with its source, ID if available, topic, goal, decisions, open threads, difficulties, corrections, and artifacts. Keep raw transcripts out of the main thread.
5. For a named feature, file, subsystem, area, or bug, search the shared record alongside chats. Check relevant code history, tickets, discussions, design docs, and incidents for shipped fixes, reversions, and ongoing reports. Skip this search only for activity recall without a named target. Before claiming a record is missing, check every location the project names for queued or recorded work, including memory, decision logs, plans, and instructions.
6. Follow "Claims about human decisions" in `skill:why` for human rulings. Preserve attributable wording and scope. Separate agent interpretations and count copies across hosts as one evidence chain.
7. Check PRs, branches, and tickets against live state. Inspect full calls and results when a claim depends on them. After an interruption, distinguish the last confirmed effect from the next planned step. A merge followed by a revert leaves the fix reverted. A test command without a result does not establish a pass.
8. If history is empty, try an earlier name or an artifact ID within scope. Report what you could establish independently and which sources were unavailable or incomplete. If nothing matches, state where you looked and stop. Do not infer that work never started.

## History sources

- For OMP, when `eval` exposes `archive`, read `help://eval/archive`. Use `archive.search` for a named topic or `archive.sessions` for general activity, then `archive.transcript` for matching turns. Without `archive`, use `read` on `session://` to list recent chats in this project and `session://<id>` to read matches when supported.
- For Codex desktop or CLI, use the conversation and any project threads or history tools the host exposes. A visible thread does not establish access to all threads.
- For either source, use relevant excerpts the user supplies. Never guess history paths, scan private stores, parse session JSONL, or transfer raw chats between hosts. Report coverage and gaps separately for each source. Unavailable history is not an empty search result.

## Output contract

Lead with the capsule, then the thread status, then the problems, then the next move. Deeper detail goes below or gets cut.

- **Capsule.** At most 5 bullets. What this work is and where it stands overall.
- **Threads.** Group chats about the same work. Prefix each thread line with exactly one supported status: `[merged #N]`, `[open PR #N]`, `[in flight <branch>]`, `[verified, uncommitted]`, `[reverted #N]`, or `[planned, not started]`. If none can be established, name the thread and its last known event as a gap in the capsule instead.
- **Problems.** At most 5, the recurring ones. Include the symptoms users keep reporting and any fix that shipped and was reverted, so the next attempt starts where the last one failed.
- **Next move.** One specific next action.

Leave out adjacent features or tickets unless they block this work. If the capsule and thread lines no longer fit on one screen, cut detail before cutting threads. Apply `skill:unslop`. Cite the host and available chat reference, such as an OMP UUID, Codex thread ID, or a dated user excerpt. Cite shared records by source (PR #, ticket ID, chat permalink, error-tracker issue). Remove private context before publishing anything.

**Reply:** the brief, to the contract above.
