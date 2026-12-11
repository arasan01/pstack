# Interface workflows

## Choose the outcome

| Request | Start with | Stop when |
| --- | --- | --- |
| Research, critique, or a specification | The [matching workflow](#workflows-for-other-requests) | Return the requested evidence or specification. Do not edit the UI. |
| Fix an existing interaction within the approved design | The current screen, its state owner, and the affected input path | Verify the fix and nearby behavior in the actual host. No new Studio installation, design file, or approval round is needed. |
| New interface or visual direction | [Steps 1–2](design.md) and [steps 3–4](build.md), in a local preview outside production | Share the working preview. Before production edits, require both approval of the direction and a request to implement it. |
| Implement an approved preview | Match the requested platform, version, and interaction to the approval record. | If covered, implement and verify in the product. Otherwise preview the affected decisions and wait for approval before production edits. |
| Build a teaching example | The [worked example workflow](../interface-design-workflow-build-example/SKILL.md) | Deliver the requested runnable journey and the decision it demonstrates. |

The approval covers the intended product, not the tool used to preview it. An HTML preview approved for a native phone app needs no second approval for that app. A desktop-only approval does not settle how phone users return to the same seat after closing its details. Show that interaction before changing the phone app. Keep the original scope when handing work to another skill or worker.

## Workflows for other requests

| If the user wants to | Read |
| --- | --- |
| Review an interface or verify a redesign | [`skill:interface-design-workflow-evaluate`](../interface-design-workflow-evaluate/SKILL.md) |
| Study a comparable product or worked example | [`skill:interface-design-workflow-study-reference`](../interface-design-workflow-study-reference/SKILL.md) |
| Judge a rendered screen against its reference | [`skill:interface-design-workflow-review-appearance`](../interface-design-workflow-review-appearance/SKILL.md) |
| Prepare a working preview for review or approval | [`skill:interface-design-workflow-review-preview`](../interface-design-workflow-review-preview/SKILL.md) |
| Create, apply, or check a `DESIGN.md` | [`skill:interface-design-workflow-visual-specification`](../interface-design-workflow-visual-specification/SKILL.md) |
| Build or revise a worked example | [`skill:interface-design-workflow-build-example`](../interface-design-workflow-build-example/SKILL.md) |

## Find guidance for a decision

- Read the [worked decisions](foundations/principles.md) for examples of applying the principles to a task.
- Look up constraints and techniques in the [platform, host, and topic guides](designbook/guide-index.md).
- Choose a comparable task from the [example catalog](designbook/catalog.md) and try it in [Interface Studio](designbook/examples/index.html). Start with the parts that fit the new task.
- Find reusable components and work areas in the [shadcn source registry](registry.json). Follow the [local install instructions](library/README.md#adapt-a-working-area).
