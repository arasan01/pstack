---
name: human-interface-design
description: "Design, implement, or review app interfaces. Reuse working controls and layouts from Studio examples in HTML, CSS, and classic JavaScript. Use for new screens, dense workspaces, input behavior, accessibility, DESIGN.md, and runnable previews on desktop, mobile, TV, web, OBS, or DAWs."
---

# Human interface design

Start with the user's task. Show the object they work on, the information they need, and the action they can take. When a scheduler moves a rehearsal, show whether the whole rehearsal fits between two bookings. A list of rooms marked **Available** cannot show that. Do not lead with the app name.

Follow all four steps for new UI. When changing an existing screen, work on the affected task and keep the entry point, platform conventions, and approved appearance. If the request is only to study, specify, or review a design, [choose that workflow](#workflows-for-other-requests) and leave the UI unchanged. Write package documentation and examples in English unless they demonstrate localization or script behavior. Use the product's language in the interface.

## Design and build an interface

### 1. Choose a working example for the task

In the same session as the request, trace one task from where the user starts to the result. Use the brief, existing records, the user's terms, and the current interface. Identify who does the task, how often, on which device, what they have on hand, and what they need to find, make, or change. If the brief is short, pick a plausible case and record the assumption in the design notes. Ask only if the answer would change the task or its consequences. Do not ask the user to write a design prompt.

Use realistic content and include a likely mistake. For example, show two files with similar names in different folders or a gap that looks long enough for a booking. Identify what would lead the user to take a different action. In a comparison, use evidence that could contradict the recommendation. For an editor, name what the user changes and what must stay fixed. For a launcher, name what opens or resumes and where focus returns. Add approval only when the task needs it.

Choose a [working Studio example](designbook/catalog.md#choose-a-studio-example-for-a-visual-reference) that lets you perform the main operation on the relevant evidence. Match what the user inspects or edits before matching the surrounding list, toolbar, or buttons. A handheld picking list can supply tap targets, but it cannot show how to find a place in a recording. For that work, start with a working timeline and use a handheld reference for reach and navigation. In a Web app, use a browser workspace for the surrounding navigation instead of borrowing a desktop window from a work-area example.

Open the example, perform the action, and read the markup, styles, and state code behind it. If adapting the example means inventing the whole work area, keep only the part it solves and look for a better primary example. When the brief names a product or you need to understand an unfamiliar workflow, [study a comparable product](../interface-design-workflow-study-reference/SKILL.md#research-a-named-product) using public, read-only material.

### 2. Write down what to keep and what to change

Create or update the project's `DESIGN.md` before editing the preview. Record the starting state, next action, evidence, entry point, input methods, and smallest supported size. Name the shadcn item, installed entry, and renderer. Under `Replace`, list the removed controls and their containers first. If a toolbar loses its commands, remove the toolbar from the comparison. Put any useful label or value in the work area that uses it. Under `Keep`, list the remaining regions with their arrangement, density, color roles, and input behavior. Do not measure a discarded container as a style to keep. Keep these notes out of the app.

Sketch the work object and how the user acts on it before adding panels. A sequence needs a time axis and an editable trim point. A placement plan needs a scale, the object's footprint, and a way to move the object. A queue sorted by deadline can use a list. Give each region a distinct job and remove regions that repeat the same information. Align comparisons on a common scale or baseline. At the smallest supported width, move infrequent setup controls before removing evidence the user needs. See [how moving a rehearsal determines the layout](foundations/principles.md#derive-a-workspace-from-a-rehearsal-move).

Lay out real content at working size. Reuse the primary example's row spacing, type sizes, alignment, groupings, and focus indicators where they support the task. A photo editor needs room to judge an image at a known scale. A handheld picker needs a readable bin address while walking. Use a [visual baseline](designbook/baselines/index.md) only for appearance choices the brief requires and the primary example does not settle.

Set type by role and platform. Make the work title and the values people use to decide or edit stronger than row metadata. Keep the row names readable at the smallest size. Use the [desktop and mobile type styles](visual-design/typography-icons.md#choose-type-styles-by-platform) and keep their relative emphasis when text grows.

Before writing CSS, name the cue that should draw the eye first at rest and when the user needs to act. Keep the reference's foreground and background together for any cue that still does that job. If the reference uses a strong color on the selected row, do not dilute it to make matching fills for a new filter or inspector. Start new regions on the work area's background. Use the narrowest mark that makes a new state clear, such as an underline on the active filter. Add a fill only when the mark does not work at the intended size.

Write the text the user needs in the current state. Start with content, object and destination names, field labels, units, and commands. When two items share a label, make the fact that distinguishes them easier to see than the shared label. Add a heading only if the document, destination, group, or step would otherwise be unclear. Show each status once in a region. In an empty list, do not show both **0 records** and **No records**. Keep any reason or next action a zero count cannot convey. Put warnings beside the decision they affect.

Identify each source with facts such as its ID, date, or scale. If the task is to spot a difference, do not print the finding under the evidence. A proof label can say **Proof A · 100%**. It cannot say **The legend is unreadable** when judging legibility is the task. Provide an equivalent description for people who cannot see the proof. Put design commentary in the review page.

Name what an action changes. For a temporary change to one exposure, copy the checkbox in [Picture comparison](library/media/index.html#picture-comparison). Use **Lighten return preview**, not **Lighten return photo** with a note about preserving originals. Explain a consequence that the label cannot convey before it happens. Keep standing preview notices outside the app. See [what text belongs on screen](visual-design/typography-icons.md#decide-which-words-belong-in-the-screen).

### 3. Adapt the working area in place

For a new local HTML preview, [install the work area](library/README.md#adapt-a-working-area). Open the installed `meta.entry` or `meta.reference` in a browser. Perform the reference task before editing. Save a screenshot and [capture the regions under `Keep`](library/README.md#compare-the-rendered-work-area). Include the surrounding navigation and workspace, not only the central object. Record the original stylesheets in `DESIGN.md`. For an existing app, start with its current work area. To install one part, follow the [part installation steps](library/README.md#install-an-individual-part).

Keep the shadcn registry and previews local. Never upload or publish the registry, Studio files, project files, or assets to a registry service. Use local item files with a cached CLI, or copy the source directly without the CLI.

Edit the installed renderer. Replace the records, labels, and actions under `Replace`. Keep the markup, stylesheets, and interaction code for the regions under `Keep`. Do not wrap existing panes in cards, enlarge titles, or add gaps to give the new task a different look. Keep existing tokens for controls and state cues. Scope new CSS to a required new control or drawing.

Start the work area with the object, queue, or location the user works on. Show its name in the switcher or in a heading, not in both side by side. If the heading names the object, label the nearby switcher by its action. Do not put a generic app name, workflow label, or decorative icon above the work, even in an unfilled row. Remove the space that row used. Put preview notices and design rationale on the review page.

On TV, copy the [Directional shelf layout](library/media/index.html#tv-shelf) for browsing. Let the first shelf's category or year be the first visible heading. If the screen needs a name for assistive navigation, label the region without adding a visible collection title. Put only evidence or actions missing from the cards beside the shelves. Reserve a prominent feature for a screen whose main task is to view that item. Put remote hints beside the affected item or in one shared guide. Show **Back** only where it takes the visitor somewhere.

Use Studio Shell for a new desktop preview. Put the adapted work area in the Studio window without changing the shell styles or scripts. The shell manages the window. The app manages selection, drafts, and history. A Web app opens as a browser page, without a simulated desktop window. Keep mobile, TV, and native apps in their own hosts. If no bundled work area fits, start with the closest working block and use existing controls to fill the gap. Name the missing operation in `DESIGN.md`. Importing the shell and utility CSS alone does not reuse a work area.

If a record list needs its location or comparison clock, copy the scope and time line from [Work queue](library/records/index.html#worklists). Put it at the start of the list on the same background. On a handheld, bring the action within thumb reach without moving the list and its scope down to the middle of the screen. Leave spare space after the work, not before it. A bottom sheet opened by the user is a separate view.

Make the first task work before adding other destinations. Open a second case and perform the different action its evidence calls for. For continuous work, change the active object and check the result and a nearby object that should stay unchanged. Support the same task with each supported input method. Then connect the rest of the requested workflow, including navigation, drafts, committing changes, reopening, and recovery. If you delegate, give the implementer the opening state, the action to try in the reference, the target cases, the UI text decisions, and the host entry point.

### 4. Inspect the running screen before handing it over

Open the actual entry point at the usual working size and the smallest supported size. Without consulting the design notes, find the object, perform the action, interrupt or undo it, and resume. Check the change on the object itself and check that nearby objects were not affected. If only a badge tells you which case is open, show the evidence. If a control needs a paragraph to explain what it affects, fix its placement or label first.

At both sizes, inspect the first view and a busy or unusual state. Cover the app name and check whether the task and next action are clear. Remove text that does not identify the work, explain scope or units, state a consequence, or help the user proceed. Remove its space too. Do not replace it with a smaller label, pill, or empty header. Check that new content has not changed the priority of the evidence, selection, or warnings. Keep headings that help users navigate, including with assistive technology.

Compare the first view and the action state at both sizes. If the strongest color draws attention away from the work, remove it from the competing element. Check the full frame in color, then in grayscale. Keep the warning, selection, and focus readable when they coincide.

For an adaptation, run the [source check](library/README.md#check-that-the-work-area-keeps-its-styles). [Compare the rendered regions](library/README.md#compare-the-rendered-work-area) at the same size and task state you captured before editing. Restore unintended changes to a region under `Keep`. Do not change the list to make the comparison pass. Compare the screenshots to see whether added text or controls help the task. Use the [HTML review workflow](../interface-design-workflow-review-preview/SKILL.md) to share the preview and reference outside the app. Stop at the preview unless the user approves production implementation.

## Interface design principles

Apply these principles together to the same object as you lay out the screen, implement the action, and check the result.

### Organize around the work

Put the evidence where the user makes the decision. Keep comparable items together. Distinguish where an object lives from views that find it. Use stable IDs when users filter or reorder items. Keep frequently used controls in stable positions. Present unfamiliar choices in order without hiding what the user needs to compare. At narrow widths, move setup controls or wrap labels before separating evidence. See [composition](visual-design/composition.md) and [density](visual-design/density-direction.md).

### Make action effects predictable

Distinguish selecting, inspecting, editing, and committing. Show what each control affects and what happens when the user acts. Mark pending work as pending. Prevent invalid changes and let users undo or recover from reversible changes. Explain irreversible effects before the user commits if the outcome is unclear. If users hit a neighboring control, fix the size or spacing of the targets. If they use the intended control but expect a different result, change its name, placement, or scope. See [interaction models](foundations/interaction-models.md).

### Preserve task continuity

Keep the draft with its object and remember the position in each view. After returning from a detail view, retrying, or resizing, let the user continue without reselecting the object or committing by accident. Do not override a more recent focus choice. If the target is gone, offer a reachable next step. Let users clear a filter when a search returns nothing. Do not prompt users to create work just because they finished a queue. See [interaction states](interaction/states.md).

### Separate the hit area from the appearance

A thin boundary can have a wide drag target. Try dragging near its edge, using the neighboring control, and scrolling in the gap. Let the pointer travel diagonally into an open submenu without closing it. Keep the control still during a press or drag. If larger hit areas interfere with each other, make room or give the current object a separate editor. See [input and feedback](interaction/input-feedback.md).

### Provide equivalent input paths

With each supported input, let users reach the same object, perform the action, see the result, and recover. Offer alternatives to dragging and hovering, such as direct value entry for a precise edit. Give controls the right roles, names, and values. Show focus and do not commit a change when focus moves. Announce meaningful results rather than every passing update. On the [intended host](designbook/guide-index.md#platform-and-host-guides), check text scaling, localized values, bidirectional text where supported, and reduced motion.

### Prioritize the cues for the next decision

Lead with the work object or the evidence that changes the user's decision. Use placement, alignment, spacing, and type before adding colored labels. Put warnings next to their cause. Distinguish selection, keyboard focus, and active toggles without relying on color alone. Hold brief peaks long enough to read them. Measure contrast against the actual background. Keep the app name and icon in the launcher or window frame. Keep document titles and useful headings with the work they identify. See [color](visual-design/color.md) and [type and copy](visual-design/typography-icons.md).

### Keep color tied to a role

Start with the background and text colors of the matched work area. Put accents on what needs attention now, such as the current selection, the next action, or a fault at its source. Start with the smallest mark that people can still see. Keep ordinary controls and inactive states quieter. Use labels, shape, or position to distinguish states that share a hue.

- Do not tint navigation, panels, and controls to match a photograph, illustration, or subject. Keep the content's palette inside the content. Do not add a gradient, glow, or colored outline with no job.
- Do not give adjacent areas their own faint tints to separate them. Use a neutral background and distinguish regions with spacing, type, or a divider. Do not fill the active filter, selected row, and detail pane with the same pale accent. Keep the selection clear in the list; use a different cue for the filter and ordinary styling for the detail.
- Do not put a high-chroma or high-contrast fill behind a static title, icon, or inactive control. Do not repeat an accent across a frame, pill, and background for the same state. One clear cue plus its label is usually enough.
- Do not assign hue by row index, initials, or decoration. Use color to distinguish items only when the colors encode a stable identity users need across views, such as named channels or plotted series. Keep necessary labels and non-color cues.

Low chroma is not the goal. Keep text and controls readable against their backgrounds. Increase contrast or chroma on the cue that needs attention rather than muting or brightening the whole palette. Keep the colors of a photo, map, waveform, chart, or launcher icon the user came to inspect. See [how to check accents beside one another](visual-design/color.md#control-the-area-and-intensity-of-an-accent).

### Make material explain structure

Use depth to show which controls are raised, which layers sit above the work, and which parts share a plane. Preserve the product's character without applying the same treatment everywhere. Keep scales flat enough to compare and check what shows through translucent surfaces. Keep reflections distinct from focus and warnings. See [material and light](visual-design/material-light.md).

### Tie motion to state

Move the result with the user's gesture. Animate a change only if it helps the user follow what happened. Do not show completion before the action finishes. Let the next input interrupt the animation without losing selection. Keep the final state readable with reduced motion. See [motion and interruption](visual-design/motion.md).

### Make spatial work operable

Let users inspect, place, or edit objects in the view they are working in. Show scale, direction, and selection, and make hidden parts discoverable. Do not put camera gestures in the edit history. Let users recover their bearings without resetting the work. Provide a plan or exact measurement when the view cannot answer the question. See [spatial workspaces](designbook/workspace-families.md#edit-an-object-in-context).

### Decide whether to use a full-width header

Use a full-width header only for a workspace-wide group of commands that does not fit elsewhere, such as a menu bar. When the commands are gone, remove the whole header, including its fill, icon, and height. Put a clock used to check appointments next to the time-window column or queue heading. Put a lone switcher, account button, or useful project name beside the work it affects. Do not turn the old title into an eyebrow or chip. At the smallest supported size, check that users can open navigation, go back, and reach every control you moved.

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
