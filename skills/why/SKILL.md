---
name: why
description: "Use for 'why does X work this way', 'why we picked Y', design rationale, regressions, postmortems, and data-backed thresholds. Cite the decision history and tradeoffs. Use how for runtime behavior."
---

# Why

Use the shared guidance in `skill:poteto-mode` within the accepted brief. Reading it does not start another workflow or select an agent or model.

Use the code to locate the decision. Do not treat behavior alone as evidence of intent. Read the commits and PR discussions that introduced or materially changed the behavior. Follow renames and linked decisions as needed. For an assigned slice, reuse the parent's valid evidence and investigate only the missing rationale. Keep the work read-only.

If the commits and PR discussions leave the rationale unclear, search the relevant sources with the tools you have. Check tickets, design docs, or team discussions. Check incident records, telemetry, error reports, or analytics when they can explain a guard, regression, or threshold. Search independent sources in parallel when useful and allowed by native policy. Name any evidence gap that matters to the answer.

Cite what the authors wrote. Separate direct evidence from inference and unanswered questions. If accounts conflict, cite each account and state where they disagree. If the answer informs a change, cite the evidence for each constraint to preserve and each past decision that no longer applies.

## Claims about human decisions

Identify who controls the action or which stage governs it. When the scope of a human decision matters, cite the speaker and the original source. Quote enough of the source to show what the decision covers. Label agent summaries as interpretations. Copies of one summary trace back to the same source and do not count as independent rulings. If the original is unavailable, leave the scope uncertain. Do not treat a paraphrase as a permission or restriction.
