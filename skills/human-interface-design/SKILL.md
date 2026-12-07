---
name: human-interface-design
description: "Design, redesign, implement, or review app interfaces for iOS, iPadOS, macOS, Android, Windows, KDE/Qt, web, OBS, and DAWs. Covers workflows, layouts, dense workspaces, accessibility, visual design, Google DESIGN.md, and runnable UI examples."
---

# Human interface design

Write documentation and examples in English unless they demonstrate localization or script behavior.

## Interface design principles

Read these principles together before designing or reviewing an interface. Apply them to the same task and state across layout, behavior, and appearance. Use the linked guides for examples and platform details, not as substitutes for the principles.

Start with the user's task and how they know it is complete. Walk it as a newcomer and as an experienced user in a hurry. Use realistic objects that can be confused, and make the detail that distinguishes them visible where the user decides.

### Organize around the work

- Name the object and the user's next decision. Keep the evidence needed for that decision together. Align values on shared rows or axes when users compare them. Use separate regions for distinct roles, such as preview and live output, not for each repeated fact.
- Use clues people recognize, such as dates, names, previews, or physical labels. Keep related labels, units, and values close. Different boundaries should show different targets or layers. Do not split a list of comparable items to make the screen look simpler.
- Distinguish where an object lives from views and filters that find it. Name destinations as places and commands as actions. Identify items by stable IDs, not their row positions, when users filter, reorder, or confirm a change.
- Set density by familiarity and frequency. Keep repeated controls in stable locations. Break up unfamiliar dependent decisions without splitting information users need to compare.
- At the smallest size, move infrequent setup before removing evidence. Preserve access to commands and a way to resume. Run the task at both sizes without relying on remembered values.

See [composition](visual-design/composition.md), [density](visual-design/density-direction.md), and [findability examples](foundations/findability.md).

### Make action effects predictable

- Name the actual target, commit point, and what stays unchanged. An action can affect a shared object even when its control sits in a preview. Do not infer scope from placement.
- Keep selection and view changes separate from edits and history. Show enough about the target and consequence beside the action. Use a constraint, preview, or Undo for a likely mistake. Make ambiguous irreversible effects explicit, but do not confirm every reversible action.
- Distinguish pending input from a confirmed result. Use distinct names for actions on different objects, including accessible names. A timestamp or count is not enough when records can share it. Check the named result and a nearby object that should stay unchanged.
- Make the intended action discoverable and its effect visible on the object. Match control movement to what changes. Prevent invalid states where possible. If people hit a neighbor, fix the target or spacing. If they press the intended control for the wrong effect, fix the label, scope, or relationship instead.

See [interaction states](interaction/states.md) and [interaction models](foundations/interaction-models.md).

### Preserve task continuity

- Name the first action the user should take on return. Keep the draft and the context needed for it with the work object. Resizing, retrying, or reopening a view does not commit or discard the draft.
- Restore the relevant selection and input destination. Do not replace a newer focus choice. If the target disappeared, offer a reachable way to continue. Restore only what matters to the unfinished task and honor an explicit cancel or reset.
- Keep search, selection, and the position in the list when navigating to a detail and back. Match empty states to their cause: show how to add the first item, clear a filter, or restore access. Do not offer a fix when an action left the list empty as intended.
- Start an edit, interrupt it, and return. The next input should reach the same object without repairing focus, and the draft should not have committed early.

See [interaction states](interaction/states.md) and the [mobile shell](designbook/examples/mobile-shell/DESIGN.md#components).

### Separate the hit area from the appearance

- Make the action reachable without enlarging every visible mark. Expand the hit area only where adjacent actions and scroll gestures remain usable.
- Account for input and host. Hover can reveal a pointer target; a finger can hide it. Include open menus. Keep targets still during a press or drag. If they compete, make room or offer a separate selector or editor.
- Consider the approach distance as well as target width. In a menu, keep a diagonal path into the submenu usable without triggering a sibling. Prefer native behavior and keep the keyboard path independent of pointer movement.
- Try the edge, a nearby target, and a scroll from the gap. Only the intended target should respond. A wider hit area does not replace an alternate input path.

See [input and feedback](interaction/input-feedback.md#same-parameter-different-acquisition-problem) and [perception](foundations/perception.md).

### Provide equivalent input paths

- With each supported input, let users reach the same object, act, see the result, and recover. Offer a discoverable alternative when the primary action requires dragging, hover, or a gesture.
- Tie names, roles, values, and state to the actual control. Keep focus visible and let users move it without acting. Use fields or keyboard steps when a drag needs an exact value. Do not hide required feedback behind hover.
- Keep target, commit point, and recovery equivalent. Announce meaningful state changes without reading every transient update. Check long translations, bidirectional text where supported, localized numbers, text scaling, and reduced motion on the intended host. Follow its units and standards.

See the [platform guides](designbook/guide-index.md#platform-and-host-guides).

### Prioritize the cues for the next decision

- Decide what the user needs to notice first. Use placement, alignment, spacing, type, and color together. Keep secondary information readable without competing. Measure text contrast on the actual background, including transparency, separately from visual priority.
- Put selection, focus, and warning cues on the objects they describe. Make them distinguishable without color alone. Keep a brief warning visible long enough to act, and distinguish held readings from live values. Use a fact once in a view. Remove labels, badges, counts, dividers, and panels that do not help users identify a target, act, or recover.
- Keep the app name and icon in launcher or window chrome, not above the work. Name the current object when orientation requires it. Leave implementation constraints outside the work screen. Show a consequence or recovery only where it matters.
- Compare the same state at working size before and after lowering an accent or removing an element. Keep the simpler treatment if the action and state remain clear.

See [color](visual-design/color.md) and [typography and icons](visual-design/typography-icons.md).

### Make material explain structure

- Decide what is on the same plane, what sits above it, and what behaves like a physical control. Use depth and material to show those relationships. Choose product character separately rather than coating every surface with the same effect.
- Keep content readable over changing backgrounds. Use consistent light direction and meaningful press cues. Distinguish focus, warning, and latched state from reflections and shadows.
- Keep shared scales and baselines intact. Use flatter treatments when depth distorts comparison. Check the same state without the effect and over the least favorable background. Provide readable fallbacks.

See [material and light](visual-design/material-light.md).

### Tie motion to state

- Animate a real change, such as an object's destination, an opened layer, or a pending action. Move the cue with the object. Do not animate a result that has not happened.
- Follow a gesture without lag. Use transitions when they help users track a discrete change. Do not delay the command or acknowledgment for decoration. Let a new action interrupt the old animation and preserve the item's selection and focus.
- Keep the result legible with reduced motion. Distinguish movement that the task requires from ornament. Interrupt or reverse the action, then check its resulting state separately from the animation.

See [motion and interruption](visual-design/motion.md).

### Make spatial work operable

- Let users perform the spatial task in the view. A model that only rotates cannot take the place of geometry editing, inspection, or sightline work.
- Give users scale, direction, occlusion, and selection cues. Let them recover orientation without resetting their work. Link the result to a plan, axis, inspector, or measurement when it makes precision or comparison easier.
- Separate view gestures from object edits. Change the view, select and edit the object, and undo without changing the view. For inspection, compare viewpoints without placing or committing the object.

See the [spatial workspace examples](designbook/workspace-families.md#edit-an-object-in-context).

## Design and build an interface

Use these four passes in the session that received the request. In OMP, put them in `todo`. Give implementers the same target task, sample records, and reference states. For a small change that keeps the look, use the existing interface as the reference.

### 1. Define the first decision and entry point in `DESIGN.md`

Make the project `DESIGN.md` the first artifact you create, before creating a preview or writing implementation code. If the project already has a `DESIGN.md`, use it and record the new decision there without replacing approved guidance.

Start with the target app, not a reference layout. Name the object the user works on, the decision they make, and the action that commits it. Name the supported inputs, host, smallest view, and cost of a mistake. Record:

- The evidence the user can inspect independently of a warning, recommendation, or summary.
- Two realistic cases the user can open. Identify the evidence that produces a different result, not just a different status label.
- What the action changes on the selected object and what stays unchanged.

Name the entry point users will open. For a new desktop design that runs as a local HTML preview, use [Studio Shell](library/workspace/index.html#studio-app) and record the project root's `index.html` and the first object or destination in its window. Keep a native implementation in its platform's host. Keep the current host and entry point for an existing app. For a new mobile or TV preview, use the chosen platform shell.
For that desktop preview, name the visible app in the outer title bar. Put any scope shared across the window, such as a shift or location, in `data-app-context` when the title or work does not already show it. Start the inner screen with the list or selected object the user works on. Keep the design rationale and demo notes in `DESIGN.md` or the review page.

Choose a runnable [Studio example by task](designbook/catalog.md#choose-a-studio-example-for-a-visual-reference). Try the reference's contrasting states at the relevant size. Inspect the evidence, act, and observe each result. Read the markup or template, styles, and state code for that sequence. Record the parts that fit the target decision in `DESIGN.md`.

In [Receipt Manager](library/records/index.html#compare-original-receipts), two £140 receipts with different printed times and receipt numbers are separate purchases. Keep both. When the printed details match, discard only the selected duplicate and leave the original in place. Two columns alone cannot perform that check. Keep the relationship between the evidence, the choice, and the record it changes.

### 2. Build a runnable start around the task object

For a new desktop HTML preview, copy the five files in `library/workspace/host/` into your project root before writing the work HTML. Follow the [Studio Shell copy steps](library/workspace/index.html#studio-app). Register your app in the copied `index.html` and build the work in `work/index.html`. Open and share the copied `index.html` as the entry point. Keep the shell styles and scripts unchanged. The shell owns the window; the app owns the work data, selection, and actions.

Start from a working region's markup, styles, and behavior in the [component library](library/index.html). Replace the sample records with the target app's objects. Keep observations separate from the expectations they are checked against. For example, changing the selected receipt must not change the printed number on the other receipt. Give each source the space and form its evidence needs, and align comparable values.

Open on the object or destination from `DESIGN.md`, with the evidence and action needed for the first decision. Put work headings on the regions they label. For example, begin with the return list and open record, both already visible, rather than a banner that introduces the returns app. Start empty only if setting up the first object is the task. Make the decision work in both cases before adding other screens.

### 3. Connect action, state, and recovery

Use [interaction states](interaction/states.md) and [input feedback](interaction/input-feedback.md). Walk the sequence with the supported inputs: select the object, act, see the result, and recover. Keep selection, pending edits, and committed state separate. Check what resumes after an interruption, where the next input goes, and whether recovery leaves other objects alone. For a full app, connect the workspaces and preserve unfinished work when switching.

### 4. Refine the cues in the working screen

Preserve the approved look of an existing interface. Apply the principles above to the initial, active, and error states of the same task. Give the decisive cue priority at working size. Use material to explain a boundary or control and motion to explain a change. Remove repeated facts and leave room for [the longest formatted value](evaluation/checks.md#check-formatted-values).

For a new visual direction, make a second layout that solves a specific problem in the first. Keep the data, task state, and smallest view the same for comparison. A palette change alone is not a second layout.

Use the [HTML review workflow](../interface-design-workflow-review-preview/SKILL.md) to share the local preview and its visual alternatives. For a preview-only request, stop there. For a new visual direction, get explicit approval before changing production UI. If production implementation is in scope, preserve the same task and recovery in the entry point users actually open.

## Workflows for other requests

| If the user wants to | Read |
| --- | --- |
| Review an interface or verify a redesign | [`skill:interface-design-workflow-evaluate`](../interface-design-workflow-evaluate/SKILL.md) |
| Study a comparable product or worked example | [`skill:interface-design-workflow-study-reference`](../interface-design-workflow-study-reference/SKILL.md) |
| Judge a rendered screen against its reference | [`skill:interface-design-workflow-review-appearance`](../interface-design-workflow-review-appearance/SKILL.md) |
| Prepare a working preview for review or approval | [`skill:interface-design-workflow-review-preview`](../interface-design-workflow-review-preview/SKILL.md) |
| Create, apply, or check a `DESIGN.md` | [`skill:interface-design-workflow-visual-specification`](../interface-design-workflow-visual-specification/SKILL.md) |
| Build or revise a worked example | [`skill:interface-design-workflow-build-example`](../interface-design-workflow-build-example/SKILL.md) |

## Decide whether to use a full-width header

Omit a full-width app header by default. Use one when it groups controls for the whole workspace that users need together, such as a menu bar. Put the project, folder, or document name where it identifies the current work. Put a lone account button beside an existing heading or in a corner without giving it a row. Place controls beside the content they affect, without covering evidence or another action. When removing a header, remove its reserved space too. At the smallest supported size, check that navigation, Back, and any relocated commands are still reachable.

## Find guidance for a decision

- Use [worked decisions](foundations/principles.md) to see how to carry a principle through a task.
- Look up constraints and techniques in the [platform, host, and topic guides](designbook/guide-index.md).
- Find a comparable task in the [example catalog](designbook/catalog.md) and try it in [Interface Studio](designbook/examples/index.html). Use the worked example as a starting design. Keep the parts that fit.
- Copy editable HTML, CSS, and JavaScript from the [component library](library/index.html).
