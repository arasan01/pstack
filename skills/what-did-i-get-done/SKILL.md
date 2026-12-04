---
name: what-did-i-get-done
description: Summarize authored commits over a user-specified time period into a concise update
---

# What did I get done

## Trigger

Use when the user asks for a short summary of work completed in a specific time range (for example: yesterday, last 3 days, or last week).

## Workflow

1. Determine the dates covered by the request.
2. Read commits within that range whose author email matches the current Git user's email.
3. Exclude merge commits and uncommitted changes.
4. Summarize the most important shipped changes in a short status update.
5. State the date range you used.

## Guardrails

- Keep the summary as short as possible without losing important details.
- Prioritize substantial behavior or architecture changes.
- Omit cosmetic-only changes (formatting, imports, minor renames).
- Describe what changed. Don't infer intent or motivation.

## Output

- One short summary suitable for a status update
- Real date range
- Optional 2-5 bullets for major changes only
