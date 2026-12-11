# Design and build an interface

### 1. Choose a working example for the task

Trace the main task from entry to result. Reuse the user's terms, records, and any current-state trace from `skill:how`. Identify who does the work, how often, on which device, and what they already know. If the brief is short, start with a plausible case and label the assumption. Ask only when the answer changes the task or its consequences. One case guides the first layout. It does not replace the rest of the requested journey.

Use realistic content and include a likely mistake. For example, show two files with similar names in different folders or a gap that looks long enough for a booking. Identify what would lead the user to take a different action. In a comparison, use evidence that could contradict the recommendation. For an editor, name what the user changes and what must stay fixed. For a launcher, name what opens or resumes and where focus returns. Add approval only when the task needs it.

Choose a [working Studio example](designbook/catalog.md#choose-a-studio-example-for-a-visual-reference) that lets you perform the main operation on the relevant evidence. Match what the user inspects or edits before matching the surrounding list, toolbar, or buttons. A handheld picking list can supply tap targets, but it cannot show how to find a place in a recording. For that work, start with a working timeline and use a handheld reference for reach and navigation. In a Web app, use a browser workspace for the surrounding navigation instead of borrowing a desktop window from a work-area example.

If the example lacks the main operation, try another example, then a working block. If none covers the whole operation, keep the closest working region and distinguish what it demonstrates from what you must design. Record the gap in the preview's `DESIGN.md`. For example, a seat view can demonstrate sight lines but cannot establish adjacency. Implement the missing decision in the preview and test consecutive seats both with and without an aisle. Do not attribute the new behavior to the reference.

[Study the reference](../interface-design-workflow-study-reference/SKILL.md) before sketching. Perform the supported part of the action and trace its markup, styles, and state change. If the installed example is already running, use it for the study and the baseline capture. For a named product, unfamiliar workflow, or themed example, also consult current public sources. Never send project content or captures to a service.

### Learn what transfers

Separate what you saw from why you think it works. Try a case where the same arrangement would lead to a different choice. If nothing on screen would change, check whether the layout hides a fact the person needs.

For example, two rooms are free at 14:00. One has another booking at 14:30. A 45-minute rehearsal fits only in the other room. Change the duration to 20 minutes and both should fit. A shared time scale exposes that difference. For checking in someone with a known booking, a searchable list may work better. Borrow the alignment from a timeline, not the transport controls or the rule that every scheduler needs lanes.

Carry this reasoning into the next step: what the user decides, which evidence can change that decision, what the action changes, and what must stay fixed. Use it to choose between layouts, brief a worker, and verify the result. Keep it in the existing task notes or review, not a new report.

### 2. Write down what to keep and what to change

Read the project's `DESIGN.md` if present. For a new direction, [prepare a working specification](../interface-design-workflow-visual-specification/SKILL.md) in the preview directory before editing. Keep proposals separate from the approved product specification. In the review notes, identify the starting state, input methods, smallest supported size, shadcn item, entry, and renderer.

Under `Replace` in the working specification, name the controls and containers that no longer fit. If a toolbar loses its commands, remove the toolbar and keep any useful value beside the work it affects. Under `Keep`, identify the retained regions, arrangement, density, color roles, and input cues. Compare only the regions you intend to retain. Keep these notes out of the app.

Sketch the work object and how the user acts on it before adding panels. A sequence needs a time axis and an editable trim point. A placement plan needs a scale, the object's footprint, and a way to move the object. A queue sorted by deadline can use a list. Give each region a distinct job and remove regions that repeat the same information. Align comparisons on a common scale or baseline. At the smallest supported width, move infrequent setup controls before removing evidence the user needs. See [how moving a rehearsal determines the layout](foundations/principles.md#derive-a-workspace-from-a-rehearsal-move).

Lay out real content at working size. Reuse the primary example's row spacing, type sizes, alignment, groupings, and focus indicators where they support the task. A photo editor needs room to judge an image at a known scale. A handheld picker needs a readable bin address while walking. Use a [visual baseline](designbook/baselines/index.md) only for appearance choices the brief requires and the primary example does not settle.

Set type by role and platform. Make the work title and the values people use to decide or edit stronger than row metadata. Keep the row names readable at the smallest size. Use the [desktop and mobile type styles](visual-design/typography-icons.md#choose-type-styles-by-platform) and keep their relative emphasis when text grows.

Before writing CSS, name the cue that should draw the eye first at rest and when the user needs to act. Keep the reference's foreground and background together for any cue that still does that job. If the reference uses a strong color on the selected row, do not dilute it to make matching fills for a new filter or inspector. Start new regions on the work area's background. Use the narrowest mark that makes a new state clear, such as an underline on the active filter. Add a fill only when the mark does not work at the intended size.

Write the text the user needs in the current state. Start with content, object and destination names, field labels, units, and commands. When two items share a label, make the fact that distinguishes them easier to see than the shared label. Add a heading only if the document, destination, group, or step would otherwise be unclear. Show each status once in a region. In an empty list, do not show both **0 records** and **No records**. Keep any reason or next action a zero count cannot convey. Put warnings beside the decision they affect.

Identify each source with facts such as its ID, date, or scale. If the task is to spot a difference, do not print the finding under the evidence. A proof label can say **Proof A · 100%**. It cannot say **The legend is unreadable** when judging legibility is the task. Provide an equivalent description for people who cannot see the proof. Put design commentary in the review page.

Name what an action changes. For a temporary change to one exposure, copy the checkbox in [Picture comparison](library/media/index.html#picture-comparison). Use **Lighten return preview**, not **Lighten return photo** with a note about preserving originals. Explain a consequence that the label cannot convey before it happens. Keep standing preview notices outside the app. See [what text belongs on screen](visual-design/typography-icons.md#decide-which-words-belong-in-the-screen).

Continue with [steps 3 and 4](build.md).
