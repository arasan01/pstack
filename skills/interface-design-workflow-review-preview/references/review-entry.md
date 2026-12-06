# HTML review entry

Keep the review outside production routes. Put the working preview, reference image, and two PNG captures in one portable folder. Use paths relative to `visual-review.json` for the two captures.

| Field | What to record |
| --- | --- |
| `task`, `state` | The user task, capture state, and viewport. Show both layouts with the same data at that size. |
| `referenceStudy.entry` | The example entry point you opened. |
| `referenceStudy.action` | The operation you performed in the example. |
| `referenceStudy.observed` | The result you saw and what stayed unchanged. |
| `referenceStudy.source` | The file and symbol you read to explain the result. |
| `reference` | The parts of the example design you will keep and what the new task or platform requires you to change. |
| `referenceCheck` | Where the chosen screen meets or falls short of that standard. |
| `chosen`, `rejected` | One `{ "image": "file.png", "observation": "..." }` per layout. Describe what you saw that decided the choice. |
| `blockers` | An array of unresolved findings. Use an empty array only after [`skill:interface-design-workflow-review-appearance`](../../interface-design-workflow-review-appearance/SKILL.md) finds no remaining blockers. |

Resolve [the generator](../scripts/create-review.mjs) from this skill:

```text
node <skill-directory>/scripts/create-review.mjs <project-directory> <preview.html> <reference-image> <visual-review.json>
```

The generator creates `review.html` beside the preview. It requires a nonempty `DESIGN.md` at the project root and a record of the example study. It rejects missing, identical, or differently sized layout captures. If any blockers remain, the review says that it is a draft, not ready for approval.

If the project has its own HTML review entry, include the same evidence and draft status. The generator checks files and fields. It cannot tell whether you performed the recorded operation or whether the screen meets the reference standard. HTML can show a design for a native app, but it cannot verify native behavior.
