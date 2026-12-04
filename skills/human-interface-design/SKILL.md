---
name: human-interface-design
description: "Design, redesign, implement, or review app UI and interactions for iOS, iPadOS, macOS, Android, Windows, KDE/Qt, web, OBS docks, and DAW or audio plugins. Create, apply, review, and update a Google DESIGN.md visual identity specification and illustrated UI catalogs. Use for workflows, layouts, dense workspaces, design systems, accessibility, or visual polish."
---

# Human interface design

Design for the work users do, the inputs they have, and the state they need to trust. A desktop mixer, a touch form, and a plugin editor do not share a density or navigation default.

Write skill documentation, captions, and examples in English. Use text in another language only when the script or wording is needed to demonstrate localization or typography.

## Use the project DESIGN.md

Use the [Google DESIGN.md format](https://github.com/google-labs-code/design.md/blob/main/docs/spec.md) for a requested DESIGN.md. Read its typed tokens and prescribed Markdown sections together. Validate new or revised files with the official CLI, then compare the resolved values with the implementation. Keep usability test logs and interaction contracts in their own guides. Start UI work by locating the applicable DESIGN.md and reading the sections for the target surface. Use its tokens, component states, and platform decisions when designing or reviewing. When asked to create or revise DESIGN.md, follow the [document workflow](designbook/design-md.md) and include small visual references where they clarify layout or behavior. For review, identify discrepancies and their user impact. For a visually consequential decision, place a small, locally bundled capture beside the rule it supports. Name the visible cue, the decision it informs, and one way to check it. Credit product captures and identify original studies. Use matched views for input, layout, or state changes. Use the [illustrated UI catalog](designbook/catalog.md) to select or create a concrete example.

![Music selected in a three-channel mixer, with focus on Muted and Music named in the inspector](assets/studies/mixer.webp)

Read this original mixer study at three levels. Which channel is selected, which control has keyboard focus, and what does the meter measure? Each answer comes from a different visible cue. Use the same method when reviewing a project screen.

## Start with the missing decision

For a new application, begin with a task in the user’s own words and the evidence they need to recognize success. For an existing application, reproduce the most consequential failure you can find. Choose a decision below, then consult the matching platform or host guide.

| When | Read |
| --- | --- |
| Identify what distinguishes CAD, DAW, video, DJ, editors, launchers, data tools, broadcast or SaaS workspaces | [Sixteen application families](designbook/workspace-families.md) |
| Prototype one industry decision and evaluate it through actual input | [Industry studio and acceptance tasks](designbook/industry-studio.md) |
| Design the navigation model, search scope, or empty states | [Findability and object identity](foundations/findability.md) |
| Carry one task from retrieval through interruption, changed data, bulk action and undo | [Runnable receipt-library case](designbook/receipt-library.md) |
| Diagnose why people cannot discover an action, predict its scope, or judge its result | [Interaction models](foundations/interaction-models.md) |
| Resolve grouping, search, memory load, or hard-to-hit controls | [Perception and motor control](foundations/perception.md) |
| Define tasks, hierarchy, states, component contracts, or accessibility | [Foundations](foundations/principles.md) |
| Tighten typography, spacing, alignment, and density | [Visual techniques](tips/visual.md) |
| Refine focus, value controls, timelines, and real-time displays | [Interaction techniques](tips/interaction.md) |
| Review a design or specify how to verify it | [Evaluation](tips/evaluation.md) |
| Choose an aesthetic direction, compare visual character, or budget whitespace | [Composition and beauty](visual-design/composition.md) |
| Adapt controls for touch, mouse, or pen and design press feedback | [Input and feedback](interaction/input-feedback.md) |
| Use light, shadow, and material finish to convey depth or luxury | [Material and light study](visual-design/material-light.md) |
| Resolve accent, warning, selection, theme collisions, and quantitative palettes | [Color roles and palette construction](visual-design/color.md) |
| Choose type roles, format changing values, and disambiguate toolbar symbols | [Typography and icons](visual-design/typography-icons.md) |
| Compare cards with tables or establish a visual direction | [Density and art direction](visual-design/density-direction.md) |
| Choose axes, thresholds, missing-data treatment, and measurement semantics | [Data presentation](visual-design/data-display.md) |
| Specify movement, rapid reversal, and reduced motion | [Motion and continuity](visual-design/motion.md) |
| Set hierarchy, density, theme or motion | [Visual design](visual-design/system.md) |
| Model editing, cancellation or external changes | [Interaction states](interaction/states.md) |
| Choose a control and specify its behavior | [Component patterns](components/patterns.md) |
| Plan a task-based usability review | [Task review](evaluation/task-review.md) |
| Design for comparison, uncertain data, or delayed feedback | [Quantitative displays](visual-design/system.md) and [routing matrix behavior](components/patterns.md) |

For example, an OBS filter with metering needs the host OS chapter + OBS + the metering tip. A web-based DAW editor needs Web + DAW + the relevant host contract, not mobile navigation by default.

## Platform and host guides

| Surface or host | Read |
| --- | --- |
| iPhone / iOS | [iPhone / iOS design decisions](designbook/platforms/ios.md) |
| iPadOS | [iPadOS design decisions](designbook/platforms/ipados.md) |
| macOS | [macOS design decisions](designbook/platforms/macos.md) |
| Android / Material | [Android / Material design decisions](designbook/platforms/android.md) |
| Windows / WinUI | [Windows / WinUI design decisions](designbook/platforms/windows.md) |
| KDE Plasma / Qt | [KDE Plasma / Qt design decisions](designbook/platforms/kde.md) |
| Design a browser application, dashboard, or data table | [Web](designbook/web.md) |
| Build an OBS dock, source, filter, or live production surface | [OBS](designbook/obs.md) |
| Build a DAW editor, audio plugin, mixer, or parameter surface | [DAW and plugins](designbook/daw.md) |
| Derive patterns from how expert applications are used | [Pro workspace case studies](designbook/pro-workspaces.md) |

## Work the task

1. **Ground it.** Identify the main task, current design system, platform and host, smallest usable surface, inputs, and consequences of a wrong action. For an existing UI, inspect the relevant screen and its implementation. Mark behavior you cannot observe as unverified.
2. **Design the flow and states.** Trace a normal task and its interruption or recovery path. Specify what users can see, edit, commit, and undo. Identify the owner of each state, especially when preview, live output, host automation, or a remote session can disagree.
3. **Choose the layout and controls.** Compare alternatives only where the choice changes the workflow. Preserve useful conventions and use native or existing components first. Keep information needed for the next decision visible. Let input method, task frequency, scanability, and available space determine density.
4. **Refine the presentation.** Use typography, contrast, grouping, and semantic tokens to reinforce the hierarchy. Add decoration and motion only when they clarify, express a requested character, or give useful feedback. Keep precision and access paths intact when restyling.
5. **Prove the task works.** Use the relevant checks in [Evaluation](tips/evaluation.md). Judge a screenshot and a task walkthrough separately. Report what passed, what failed, and what could not be exercised.

For a visual redesign, render the changed component in its default, selected, interrupted, and result states with the same real content. Compare the current and previous captures at viewing size, then operate the primary path. A polished list can still lose its visual hierarchy in a modal or lose its last successful undo after an ineligible action. Carry verified decisions into [the visual identity specification](designbook/design-md.md).

Before handing off a broad design task, try to disprove your strongest assumption. Choose the smallest realistic change that could make the next action wrong: an identically named item appears, focus moves during an update, an operation partly succeeds, or a filter hides a selected target. Follow the outcome into the next screen. Fix the highest-impact failure you observe and repeat that path. State what you exercised and what still depends on an actual device or user.

For design, return the task flow, important states, layout or control decisions, and how to verify them. For review, give the most consequential findings first, each with the observed evidence, user impact, and a proposed fix. Implement only when the request includes it.

This skill owns UI structure, behavior, appearance, and usability. [Architect](../architect/SKILL.md) covers software boundaries and data ownership beyond the UI. [Deslop](../deslop/SKILL.md) covers code and prose cleanup, not the merits of a visual direction.

## Start from a failure you can reproduce

When giving a design recommendation, show the actual content, current state, user action, expected result, and the difficult case that would invalidate it. Mark invented measurements as fixture values. These worked examples give starting points:

- A hidden input clips below the fold in a 16-channel mixer: [Qt density and slider geometry](designbook/platforms/kde.md) and [meter typography and states](visual-design/system.md).
- Three selected clips have different gains: [absolute assignment, relative changes, and undo](designbook/platforms/macos.md).
- A source is shared between preview and program: [OBS action scope](designbook/obs.md).
- Automation arrives while a band is being dragged: [EQ coordinate mapping and gesture ownership](designbook/daw.md).
