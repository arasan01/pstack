---
name: human-interface-design
description: "Design, implement, or review app interfaces. Reuse working controls and layouts from Studio examples in HTML, CSS, and classic JavaScript. Use for new screens, dense workspaces, input behavior, accessibility, DESIGN.md, and runnable previews on desktop, mobile, TV, web, OBS, or DAWs."
---

# Human interface design

Start with the user's task. Show the object they work on, the information they need, and the action they can take. When a scheduler moves a rehearsal, show whether the whole rehearsal fits between two bookings. A list of rooms marked **Available** cannot show that. Do not lead with the app name.

Read all the principles below for every interface task. Apply them again as you implement and exercise the same task. Use the product's language in the interface. Write package documentation and examples in English unless they demonstrate localization or script behavior.

## Choose the outcome

Read [the task and approval rules](workflows.md) before acting. For a review or study, follow the matching workflow without editing the UI. Fixes within an approved design need no new approval. For a new direction, share a working preview outside production. Wait for approval of the direction and a request to implement it before changing the product.

## Design and build an interface

For a new design, read [steps 1–2: study and specify](design.md), then [steps 3–4: adapt and inspect](build.md). For an approved implementation, start at step 3. Read each file separately before doing its steps.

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

Move the result with the user's gesture. Animate a change only if it helps the user follow what happened. Decide what must stay aligned throughout the motion. For example, a marker anchored to a 3D part must follow the same point as the camera turns. Watch the rendered sequence between endpoints. Do not show completion before the action finishes. Let the next input interrupt the animation without losing selection. Keep the final state readable with reduced motion. See [motion and interruption](visual-design/motion.md).

### Make spatial work operable

Let users inspect, place, or edit objects in the view they are working in. Show scale, direction, and selection, and make hidden parts discoverable. Do not put camera gestures in the edit history. Let users recover their bearings without resetting the work. Provide a plan or exact measurement when the view cannot answer the question. See [spatial workspaces](designbook/workspace-families.md#edit-an-object-in-context).

### Decide whether to use a full-width header

Use a full-width header only for a workspace-wide group of commands that does not fit elsewhere, such as a menu bar. When the commands are gone, remove the whole header, including its fill, icon, and height. Put a clock used to check appointments next to the time-window column or queue heading. Put a lone switcher, account button, or useful project name beside the work it affects. Do not turn the old title into an eyebrow or chip. At the smallest supported size, check that users can open navigation, go back, and reach every control you moved.
