---
name: human-interface-design
description: "Design, redesign, implement, or review app UI and interactions for iOS, iPadOS, macOS, Android, Windows, KDE/Qt, web, OBS docks, and DAW or audio plugins. Create, apply, review, and update a Google DESIGN.md visual identity specification and illustrated UI catalogs. Use for workflows, layouts, dense workspaces, design systems, accessibility, or visual polish."
---

# Human interface design

Use this skill to make a task understandable, operable, and verifiable in its intended environment. Write documentation and examples in English. Use another language to demonstrate localization or script behavior.

## Design and verify a task

Read the [design principles](foundations/principles.md) and the relevant platform and host guides before sketching. Keep one representative task and one likely mistake or interruption in view through all four passes. Carry the same objects, constraints, and expected outcomes forward.

1. **Define the work.** Name the operator, their experience, task frequency, cost of error, input, host, and smallest supported view. Write the intended result in the user's words. For an existing interface, reproduce the task and inspect its implementation. When adapting another product, study a [comparable workflow](tips/evaluation.md#compare-with-a-reference) before borrowing its appearance. Separate observed behavior from what is documented or unknown. **Check:** name what must change, what must stay unchanged, and how the operator can tell.
2. **Structure the workspace.** Apply the principles of recognition, proximity, and disclosure to the decisions in the task. Use [composition](visual-design/composition.md) and [density](visual-design/density-direction.md#choose-density-for-familiarity-and-frequency) to place the work object, evidence, action, and result. Start without decorative styling. Compare different arrangements if the decision is uncertain. **Check:** walk the task at the intended and minimum sizes. Can the operator see what to compare and the effect of the next action without losing the target?
3. **Specify behavior and access.** Revisit the principles of control and recovery in [interaction states](interaction/states.md) and [input and feedback](interaction/input-feedback.md). Decide which object owns each state. Specify what changes during input, what commits, what cancel or Undo restores, and where focus goes. In a spatial task, let the operator change the view and act on the object. A view change must not edit the object or enter its edit history. **Check:** use the supported inputs to replay the main task and the recovery case. Check accessible names, focus, and any alternative to dragging.
4. **Refine the visual and motion cues.** Reapply the principles to the elements the operator needs to notice first. Use the [color](visual-design/color.md), [typography and icons](visual-design/typography-icons.md), [material](visual-design/material-light.md), and [motion](visual-design/motion.md) guides that bear on the decision. Compare candidates with the same content, size, and state. **Check:** inspect actual-size captures of the idle, active, and recovery states. Look for competing accents, misalignment, unreadable or clipped text, and motion that obscures the result. Check minimum contrast separately from visual priority.

**Repeat the principles at every pass.** Reread the relevant principle and connect it to a decision for this task. In the working notes, record the decision, the tradeoff, and the result you expect to observe. Check the pass at the fidelity you have before adding detail. Mark what the sketch or prototype cannot prove. If a later check fails, return to the first pass whose decision caused the failure. Revise that decision and replay the affected checks. For a small change, reuse the decisions that still hold and verify the assumptions the change depends on. See [one principle across four passes](foundations/principles.md#carry-one-principle-through-all-four-passes).

**Agree on the direction in HTML before implementation.** For a new design or a redesign that changes the look or feel, add a preview to a separate [HTML design review shell](tips/evaluation.md#agree-on-the-design-direction). Open it and show it to the user. Agree on what the interface should look like, how its main interaction should feel, and what must stay unchanged. Wait for explicit approval before editing production UI. A design request or silence is not approval of a specific preview.

Link to the working example and say whether it already replaces the version readers use. After approval, use the reviewed code when it meets the agreed requirements. Verify it from the entry point readers will use.

**Verify in the real host.** Follow the [evaluation checks](tips/evaluation.md). For a redesign, compare the original and revision at the same size, data, and task state. Apply the [AI slop checks](tips/evaluation.md#reject-ai-slop-in-working-screens) before visual approval. Operate the main task and the recovery case. Inspect the images yourself. Report what passed, what failed, and what you could not verify. A screenshot does not prove that an action works.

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

- Music must keep reaching Master after you disconnect only its Broadcast send: [Monitor mix](designbook/examples/index.html#app=monitor-mix) and the [mixer component rationale](designbook/design-md.md#component-rationale-for-a-live-mixer).
- A clipped channel is below the fold: [Qt density and slider geometry](designbook/platforms/kde.md) and [meter states](visual-design/system.md).
- Selected clips have different gains: [absolute and relative changes](designbook/platforms/macos.md).
- A source appears in preview and program: [OBS action scope](designbook/obs.md).
- Automation changes a band during a drag: [EQ coordinates and gesture ownership](designbook/daw.md).

[Architect](../architect/SKILL.md) covers software boundaries and data ownership beyond the UI. [Deslop](../deslop/SKILL.md) covers code and prose cleanup.
