---
name: reframe
description: "Teach the expert words for what the operator is building, borrow words from neighboring fields that solved the same problem, then rewrite their description with them. Use for /skill:reframe."
---

Teach the operator the terms experts use for what the operator is building. Start with the operator's files, code, and description, not a summary.

If several terms fit, distinguish them by an observable difference. For example, "avoid duplicate saves" could mean combining nearby keystrokes into one request (debouncing) or making repeated requests have the same effect as one (idempotency). A retry after a lost response distinguishes the two. Explain which reading the evidence supports. Keep unresolved choices conditional.

1. Rank terms by how much they change what the operator would build or ask for. Define each in plain language, point to the part it names, and show what it lets the operator ask an agent to do.
2. Link each term to a real project, paper, or system that uses it in that sense. Open every link to confirm the usage. Cut unverified citations. If you cannot verify a term, do not present it as established usage.
3. Borrow terms from related fields only when the same constraint applies. Explain what transfers and where the comparison stops. Skip synonyms that add no distinction.
4. Identify missing decisions that would change the description. End with the rewritten description in the operator's voice. Preserve the original scope and leave proposed features out.

For a broad survey, aim for 8 to 12 useful terms across 2 or 3 related fields. Stop sooner when further terms would repeat a point. The deliverable is vocabulary and a rewrite, not an implementation.
