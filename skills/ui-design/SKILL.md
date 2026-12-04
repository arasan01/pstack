---
name: ui-design
description: "Design, redesign, implement, or review app UI and interactions for iOS, iPadOS, macOS, Android, Windows, KDE/Qt, web, OBS docks, and DAW or audio plugins. Create, apply, review, and update a project DESIGN.md and illustrated UI catalogs. Use for workflows, layouts, dense workspaces, design systems, accessibility, or visual polish. UI設計、操作設計、高密度UIのレビューにも使う。"
---

# UI design

Design for the work users do, the inputs they have, and the state they need to trust. A desktop mixer, a touch form, and a plugin editor do not share a density or navigation default.

## Use the project DESIGN.md

Start UI work by locating the applicable DESIGN.md and reading the sections for the target surface. Use its tokens, component states, and platform decisions when designing or reviewing. When asked to create or revise DESIGN.md, follow the [document workflow](designbook/design-md.md) and include small visual references where they clarify layout or behavior. For review, identify discrepancies and their user impact. Use the [illustrated UI catalog](designbook/catalog.md) to select or create a concrete example.

## Route by surface and problem

Read the foundation and the matching platform chapter. Add a domain chapter when the task calls for it. Open only the tips relevant to the decision.

| When | Read |
| --- | --- |
| Define tasks, hierarchy, states, component contracts, or accessibility | [Foundations](foundations/principles.md) |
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
| Tighten typography, spacing, alignment, and density | [Visual techniques](tips/visual.md) |
| Refine focus, value controls, timelines, and real-time displays | [Interaction techniques](tips/interaction.md) |
| Review a design or specify how to verify it | [Evaluation](tips/evaluation.md) |
| Set hierarchy, density, theme or motion | [Visual design](visual-design/system.md) |
| Model editing, cancellation or external changes | [Interaction states](interaction/states.md) |
| Choose a control and specify its behavior | [Component patterns](components/patterns.md) |
| Plan a task-based usability review | [Task review](evaluation/task-review.md) |
| Explain a contested decision using design literature | [Seven books applied to UI decisions](references/books.md) |

For example, an OBS filter with metering needs the host OS chapter + OBS + the metering tip. A web-based DAW editor needs Web + DAW + the relevant host contract, not mobile navigation by default.

## Work the task

1. **Ground it.** Identify the main task, current design system, platform and host, smallest usable surface, inputs, and consequences of a wrong action. For an existing UI, inspect the relevant screen and its implementation. Mark behavior you cannot observe as unverified.
2. **Design the flow and states.** Trace a normal task and its interruption or recovery path. Specify what users can see, edit, commit, and undo. Identify the owner of each state, especially when preview, live output, host automation, or a remote session can disagree.
3. **Choose the layout and controls.** Compare alternatives only where the choice changes the workflow. Preserve useful conventions and use native or existing components first. Keep information needed for the next decision visible. Let input method, task frequency, scanability, and available space determine density.
4. **Refine the presentation.** Use typography, contrast, grouping, and semantic tokens to reinforce the hierarchy. Add decoration and motion only when they clarify, express a requested character, or give useful feedback. Keep precision and access paths intact when restyling.
5. **Prove the task works.** Use the relevant checks in [Evaluation](tips/evaluation.md). Judge a screenshot and a task walkthrough separately. Report what passed, what failed, and what could not be exercised.

For design, return the task flow, important states, layout or control decisions, and how to verify them. For review, give the most consequential findings first, each with the observed evidence, user impact, and a proposed fix. Implement only when the request includes it.

This skill owns UI structure, behavior, appearance, and usability. [Architect](../architect/SKILL.md) covers software boundaries and data ownership beyond the UI. [Deslop](../deslop/SKILL.md) covers code and prose cleanup, not the merits of a visual direction.
