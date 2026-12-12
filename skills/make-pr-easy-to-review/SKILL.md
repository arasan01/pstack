---
name: make-pr-easy-to-review
description: "Draft or revise a PR title and description from the diff, guide a reviewer through a change, or organize commits without changing behavior. Use for skill:make-pr-easy-to-review, PR descriptions, review notes, or history cleanup."
---

# Make a PR easy to review

Write for the teammate deciding whether to merge. What problem can they recognize, what changes for them, and which assumption is worth checking?

## Establish the facts

- For an existing PR, resolve the supplied URL or current branch. Read its actual base and head, description, linked issue, and relevant discussion. For a draft without a PR, use the intended base and the changes the user wants included. Never require a push to draft text.
- Read the diff against that base, not a list of commit subjects. For a stack, explain this branch's change relative to its parent. Separate generated output from its source. Check the affected caller and the evidence for the result.
- Take intent from the request, issue, or author. Take behavior from the diff. Take verification from actual results for this revision. If they disagree, flag the discrepancy rather than inventing a rationale. Preserve author context that the diff cannot explain.

## Write the title and body

Follow the repository's language, template, and title convention. Keep required fields, issue links, closing keywords, attribution, and checkboxes accurate. Otherwise, use a short title naming the outcome. Prefer "Keep unsaved filters when switching tabs" to "Improve filter state management".

Lead with the concrete situation that motivated the change. Explain the difference the reader will observe and the mechanism only where it explains that difference. For a refactor, identify what stays the same and what is now easier to change. For a documentation edit, name the decision or instruction that was wrong. Do not invent a user incident.

A small fix can fit in a paragraph and a verification sentence. Add headings only where a reviewer needs to find a separate decision. Do not repeat the title as a summary, narrate the implementation, inventory files, or add empty risk and scope sections.

For example, given a verified fix for a stale response:

> **Keep the selected invoice open when requests finish out of order**
>
> Opening B while A was still loading could leave B selected but show A's total. The details pane now ignores responses for an invoice that is no longer selected.
>
> I delayed A's response until after B loaded. B's number and total stayed visible.

For a larger change, show where the important decision lives and why to inspect it first. For example, "Start with `decodeRecord`: old writers omit `currency`. The reader must accept those records before the new writer rolls out." Include compatibility, deployment order, rollback limits, and rejected alternatives only when they affect the decision. If the PR mixes independent changes that notes cannot clarify, suggest a split.

State what was exercised and the result. Give a reproducible command or short scenario. Distinguish local results from CI, and tests from an end-to-end run. Name missing or failed checks and what remains uncertain. For performance, give comparable before and after values with units. For UI changes, describe the action and visible result at the relevant size. Link supporting captures only if sharing is permitted and reviewers can access them. Never paste private paths, agent transcripts, or raw logs.

Use `skill:technical-writing` and `skill:unslop`. Write directly in the project's language. Do not translate English section names into a checklist. Remove any sentence that could describe an unrelated PR unchanged.

## Deliver only what was requested

- **Draft or critique:** Return the requested text or findings. If asked for only the body, omit the title and commentary. Do not publish, annotate the diff, change code, or rewrite history.
- **Update an existing PR:** Follow [Update without losing another author's work](#update-without-losing-another-authors-work). Return the URL and any unresolved discrepancy.
- **Review notes:** Point to the decision and the concrete failure a reviewer should look for. Post comments only when requested. Do not repeat the body on individual lines.
- **Open a new PR:** Return the prepared title and body to the calling [Opening a PR](../arasan01-mode/playbooks/opening-a-pr.md) workflow. The caller handles publication.

## Update without losing another author's work

1. Compare the current base and head revisions and requested fields with the version you drafted against. If the diff changed, refresh the claims and verification. Merge intervening edits without dropping another author's context.
2. Write only the requested fields. Use a conditional update against the version you read when supported. A head SHA alone cannot protect edits to the description. If someone is editing concurrently and the tool cannot guard the write, coordinate first or return the revised draft and conflict without publishing.
3. On a rejected update, reconcile against the latest version rather than retrying the old payload. Read back the published fields and both revisions. If they changed again, report what is live and what still needs reconciliation.

## History cleanup

Only rewrite commits when the user requests it or approves a specific plan. Explain the grouping and any required push before rewriting. Confirm the intended repository, branch, base, and exact head, especially for forks. Preserve unrelated work and use an isolated checkout if needed.

Record the original tip and its tree ID with `git rev-parse <original-tip>^{tree}`. Group by reviewable behavior and dependencies. Keep a change with its tests. Separate mechanical moves from logic when that makes the logic easier to inspect. Do not bypass hooks.

Compare `git rev-parse HEAD^{tree}` with the recorded tree ID and check the complete diff against the unchanged base. Stop on any content difference or unexpected head movement. A matching tree proves content identity, not permission to push. A force-push requires separate authorization and a lease against the verified remote tip.
