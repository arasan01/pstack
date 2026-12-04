---
name: get-pr-comments
description: Fetch and summarize review comments from the active pull request
---

# Get PR comments

## Trigger

Use this skill when the user needs a prioritized summary of feedback on the active pull request.

## Workflow

1. Identify the active PR for the current branch.
2. Fetch review comments and discussion comments.
3. Group feedback by severity and by whether it calls for action.
4. Return a short list of actions in priority order.

## Output

- Grouped feedback summary
- Action list ordered by priority
- Open questions that still need clarification