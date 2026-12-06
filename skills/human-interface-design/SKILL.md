---
name: human-interface-design
description: "Design, redesign, implement, or review app UI and interactions for iOS, iPadOS, macOS, Android, Windows, KDE/Qt, web, OBS docks, and DAW or audio plugins. Create, apply, review, and update a Google DESIGN.md visual identity specification and illustrated UI catalogs. Use for workflows, layouts, dense workspaces, design systems, accessibility, or visual polish."
---

# Human interface design

Use this skill to make a task understandable, operable, and verifiable in its intended environment. Write documentation and examples in English. Use another language to demonstrate localization or script behavior.

## Design and verify a task

1. **Define the task.** State who uses the interface, what they already know, how often they perform the task, and what a mistake costs. Name the device, input, host application, and smallest supported view. Use the user's words to describe the goal and the result they need to see.
2. **Trace the current behavior.** For an existing UI, open the screen, reproduce the problem, and read the implementation. Identify what the user can inspect, edit, commit, and undo. Distinguish draft changes from live output and externally owned values. Mark behavior you cannot observe as unverified.
3. **Study a comparable product when adapting its design.** Find an actual product that supports the same task for the same kind of operator. Open its manual and its working screens or demo. Trace what the operator selects, what changes during input, what commits, and what cancel or Undo restores. Separate what you saw, what the manual describes, and what remains unknown. Use the workflow evidence to design the interaction; use a visual theme separately for color, typography, and material.
4. **Place the action beside its result.** Keep the objects users compare and the result of their next action in view. Set [density and guidance](visual-design/density-direction.md#choose-density-for-familiarity-and-frequency) for this task. A practiced operator and a first-time visitor need different cues. Use familiar controls when they state the action clearly. In a spatial task, let the user change the view and select the actual object to inspect or edit. A view change must not change the object or enter its edit history.
5. **Agree on the direction in HTML before implementation.** For a new design or a redesign that changes the look or feel, add a preview to a separate [HTML design review shell](tips/evaluation.md#agree-on-the-design-direction). Open it and show it to the user. Agree on what the interface should look like, how its main interaction should feel, and what must stay unchanged. Wait for explicit approval before editing production UI. A design request or silence is not approval of a specific preview.
6. **Verify the work.** Follow the [evaluation checks](tips/evaluation.md). Review [what draws attention first](visual-design/color.md#control-the-area-and-intensity-of-an-accent) as well as minimum contrast. For new or redesigned screens, apply the [AI slop checks](tips/evaluation.md#reject-ai-slop-in-working-screens) before visual approval. Operate the main task and one error or recovery path. Inspect the images yourself. Record what passed, what failed, and what you could not verify.

For a visual redesign, follow the [worked-example procedure](tips/evaluation.md#redesign-a-worked-example). Compare the original and revision with the same data, dimensions, and task state. Fix the cause of a visible or operational failure, then replay the task. A screenshot does not prove that an action works.

For a design, report the task, the important states, the reason for the layout, and the verification steps. For a review, lead with the most consequential findings. Give the evidence, user impact, and proposed fix for each one. Implement a fix only when the request includes implementation.

## Apply the project DESIGN.md

If the project has a DESIGN.md, read the sections for the target screen before changing it. Check the tokens, component states, and platform decisions against the implementation.

If the request includes creating or revising DESIGN.md, use the [Google DESIGN.md format](https://github.com/google-labs-code/design.md/blob/main/docs/spec.md) and follow the [document workflow](designbook/design-md.md). Validate the file with the official CLI. Compare the resolved values with the running interface. Keep test logs and interaction contracts in their own guides.

When an image supports a rule, bundle the smallest capture that shows the deciding cue. State what the reader should notice and how to check it. Use matched captures for a change in state, input, or layout. Credit product captures and identify original studies. Use the [illustrated catalog](designbook/catalog.md) to find an example.

## Choose the guide for the decision

| Decision | Guide |
| --- | --- |
| Identify the work and conventions of an application family | [Application families](designbook/workspace-families.md) and [professional workspace cases](designbook/pro-workspaces.md) |
| Prototype or verify a specific interaction | [Studio tasks](designbook/industry-studio.md) and the [receipt library walkthrough](designbook/receipt-library.md) |
| Define a task, state owner, component contract, or access path | [Foundations](foundations/principles.md), [interaction states](interaction/states.md), and [component patterns](components/patterns.md) |
| Explain why a control is hard to find, understand, or reach | [Findability](foundations/findability.md), [interaction models](foundations/interaction-models.md), and [perception](foundations/perception.md) |
| Choose grouping, density, typography, or icons | [Composition](visual-design/composition.md), [density](visual-design/density-direction.md), [typography and icons](visual-design/typography-icons.md), and [visual techniques](tips/visual.md) |
| Choose color, contrast, material, or motion | [Color](visual-design/color.md), [material and light](visual-design/material-light.md), [motion](visual-design/motion.md), and [visual design](visual-design/system.md) |
| Set axes, thresholds, units, missing data, or route state | [Data presentation](visual-design/data-display.md), [quantitative examples](visual-design/system.md), and [routing matrix behavior](components/patterns.md) |
| Design a control for touch, mouse, pen, or keyboard | [Input and feedback](interaction/input-feedback.md) and [interaction techniques](tips/interaction.md) |
| Evaluate a design or plan a usability session | [Evaluation](tips/evaluation.md) and [task review](evaluation/task-review.md) |

### Platform and host guides

| Platform or host | Guide |
| --- | --- |
| iOS | [iPhone](designbook/platforms/ios.md) |
| iPadOS | [iPad](designbook/platforms/ipados.md) |
| macOS | [macOS](designbook/platforms/macos.md) |
| Android | [Android and Material](designbook/platforms/android.md) |
| Windows | [Windows and WinUI](designbook/platforms/windows.md) |
| KDE | [KDE Plasma and Qt](designbook/platforms/kde.md) |
| Web | [Web](designbook/web.md) |
| OBS | [OBS docks, sources, filters, and live controls](designbook/obs.md) |
| DAW or audio plugin | [DAW and plugins](designbook/daw.md) |

Read both platform and host guides when the task crosses those boundaries. For example, use the Web and DAW guides for a DAW editor built with browser technology. For an OBS meter, use the host OS guide, OBS guide, and [metering guidance](tips/interaction.md).

### Reproduce a boundary case

- Music has input but its Broadcast send is muted: [Monitor mix](designbook/examples/index.html#app=monitor-mix) and [metering guidance](tips/interaction.md).
- A clipped channel is below the fold: [Qt density and slider geometry](designbook/platforms/kde.md) and [meter states](visual-design/system.md).
- Selected clips have different gains: [absolute and relative changes](designbook/platforms/macos.md).
- A source appears in preview and program: [OBS action scope](designbook/obs.md).
- Automation changes a band during a drag: [EQ coordinates and gesture ownership](designbook/daw.md).

[Architect](../architect/SKILL.md) covers software boundaries and data ownership beyond the UI. [Deslop](../deslop/SKILL.md) covers code and prose cleanup.
