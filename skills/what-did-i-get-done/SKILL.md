---
name: what-did-i-get-done
description: Summarize authored commits over a user-specified time period into a concise update
---

# What did I get done

## Trigger

Use when the user asks for a short summary of work completed in a specific time range (for example: yesterday, last 3 days, or last week).

## Workflow

1. Resolve relative dates in the user's time zone, or state the local zone you used. For a calendar day, include local midnight and exclude the next midnight. Distinguish "last week" from "the last seven days."
2. Use the requested repositories and refs. Otherwise, use the current repository and history reachable from `HEAD`. Match the configured Git email exactly unless the user specifies other author identities.
3. Read non-merge commits with `git log --no-merges --format='%H%x09%ae%x09%aI%x09%s'`. Filter by author email and author timestamp. Compare instants with their offsets. Git's `--since` and `--until` filter by committer date and can miss rebased work.
4. Inspect the relevant diffs. Group related commits by outcome and account for reverts. Exclude uncommitted changes. If nothing matches, state the range and scope searched rather than concluding the user did no work.
5. Describe what the author changed. Call a change merged or deployed only if separate evidence establishes that status. A commit on a feature branch proves neither.

## Guardrails

- Keep the summary as short as possible without losing important details.
- Prioritize substantial behavior or architecture changes.
- Omit cosmetic-only changes (formatting, imports, minor renames).
- Describe what changed. Don't infer intent or motivation.

## Output

- One short summary suitable for a status update
- Exact date range and time zone
- Optional 2-5 bullets for major changes only
