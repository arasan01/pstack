---
name: recall
description: "Reconstruct your recent working context from your own chat history, live state, and the shared record (user reports, prior fixes, incidents), then hand back a tight current-state brief. Use for 'recall my work on X', 'catch me up', 'what have I been working on', 'where did I leave off', before starting or resuming work, and before telling the user that something was never recorded."
---

# Recall

**Before starting or resuming work, recover what the user was doing, where it stands, and what to do next.**

Read only what you need for the threads in scope.

Use chat history to find what was done and decided. Use source control, tickets, team discussions, design docs, and incident or error records to find user reports, fixes that shipped or were reverted, and ongoing failures. Do not reconstruct the history of a feature from transcripts alone.

Find transcripts through OMP's workspace-scoped session store (`~/.omp/agent/sessions/<encoded-cwd>/*.jsonl` or the active profile/XDG path). JSONL headers and tool events are not necessarily chat messages. Never scan unrelated workspaces.

1. Choose the workflow first. To resume a specific chat, use the `session-pickup` playbook. To save guidance by topic or maintain a personal skill, use `skill:better-days`. A summary for a human is a different task. Recall recovers context from recent chats before you act. If the user already gave you the paths, branch, and change, use that information without searching for it again.
2. Set the time range, the topic if named, and the workspace before searching. Default to the last 7 days for "recent" and to the active workspace. Read another project's transcripts only when asked. State the scope. Do not quietly replace "all" with "recent N".
3. For one or two chats, search directly. Split a large set across independent read-only investigators when native delegation rules permit. Order sessions by modification time, not UUID. Search for the topic, then read only matching chats and relevant turns. Skip the current chat and obvious subagent, eval, and test records. Return one block per chat. Include its topic, goal, decisions, open threads, difficulties and corrections, and artifacts. Cite the session ID and keep raw transcripts out of the main thread.
4. Search the shared record whenever the topic names a feature, file, subsystem, area, or bug. Use the sources relevant to the question and the tools actually available. Find the current state, what was tried and did not hold, and what users still report. Run independent searches alongside transcript mining when native policy permits. Report material gaps or empty results. Before saying something was never recorded, check every location the project's standing rules name for queued or recorded items, such as memory, decision logs, planning files, or instructions. Skip the shared search only for activity recall with no named target, such as "what did I do this week".
5. Follow [Claims about human decisions](../why/SKILL.md#claims-about-human-decisions) for human rulings. Preserve the attributable original wording and source when scope matters. Separate agent interpretations and count copies as one evidence chain.
6. Check surfaced PRs, branches, and tickets against live state through the available repository and forge tools. When the answer hinges on tools an agent ran, files it read, or errors it hit, inspect the relevant full transcript records, not only a trimmed summary.
7. Write the brief to the contract below. Group by thread and stay on the named topic.

## Output contract

Lead with the capsule, then the thread status, then the problems, then the next move. Deeper detail goes below or gets cut.

- **Capsule.** At most 5 bullets. What this work is and where it stands overall.
- **Threads.** One line each, prefixed with exactly one status tag: `[merged #N]`, `[open PR #N]`, `[in flight <branch>]`, `[verified, uncommitted]`, `[reverted #N]`, or `[planned, not started]`. A thread with no tag is not done yet, so tag it.
- **Problems.** At most 5, the recurring ones. Include the symptoms users keep reporting and any fix that shipped and was reverted, so the next attempt starts where the last one failed.
- **Next move.** One specific next action.

Leave out adjacent features or tickets unless they block this work. If the capsule and thread lines no longer fit on one screen, cut detail before cutting threads. Apply the **unslop** skill. Cite chats by UUID and shared records by their source (PR #, ticket ID, chat permalink, error-tracker issue). Remove private context before publishing anything.

**Reply:** the brief, to the contract above.
