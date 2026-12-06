# Evaluate a UI change

Operate the task before judging the appearance. Record the browser or host, input method, viewport, and result. Mark any untested condition as unverified.

| Check | What to do | What to record |
| --- | --- | --- |
| Task and state | Complete the main task. Make a likely mistake and recover. Interrupt a draft and resume it. | The target, result, wrong action, and recovery. |
| Input and accessibility | Use the supported keyboard, pointer, and touch paths. Check names, roles, values, focus, contrast, text scaling, and alternatives to dragging. | The input method and the exact action or cue that passes or fails. |
| Appearance and layout | Inspect the normal and minimum sizes. Try long text, relevant themes, and simultaneous states. | Matched images and the specific cue you could or could not find. |
| Host and real time | Reopen, resize, reconnect, or apply an external update when the task requires it. Use representative data for real-time work. | The host version, observed state, and limits of the fixture. |

When the launch method is a requirement, verify that method. If users open local HTML without a server, test from `file://`.

When an app must resume after a layout or window switch, start a real edit before switching. Check that the same item, draft, selection, and focus return. Send the next input without clicking the editor again. Check that the input reaches the intended control and does not commit work early.

## Agree on the design direction

1. Reuse the project's HTML design review shell or create a separate local HTML index. Add a named, openable preview to it. Keep the preview outside production routes and assets. For a native target, use HTML to agree on direction, not to prove native behavior.
2. Show the main task with sample content at the intended size. Make the deciding interaction operable. Include the current design or a second candidate when a choice matters. Compare the same content, viewport, and task state. For a visual-only browser change, reuse the working interface when you can isolate it. Switch candidates without clearing open windows, selection, or drafts.
3. Open the preview in a browser before sharing it. Point to the differences the user can see or try, such as how a control presses, how a layer overlaps a window, or where focus returns. State which behavior is simulated and which behavior must stay unchanged.
4. Share the HTML entry point and ask for the design decision. Record the approved candidate, target platforms, and agreed constraints. Ask again before applying the candidate to an unapproved platform or changing the approved direction. If the user asks for changes, revise the preview and show it again. Do not start production edits while the direction is unapproved. Approval of a preview does not replace verification of the implementation.

## Reject a pattern for an observed failure

| Reject the design if | Try this | Check again |
| --- | --- | --- |
| Users lose the target between its control and the result. | Put the result beside the control, or keep the target and result visible across views. | In a mixer, mute one channel. Verify its send stops and adjacent sends do not change. |
| Selection, focus, and warning compete or depend on color alone. | Put each cue on the object it describes. Remove one accent at a time. | Show all three states at once. Identify each in the normal view and in grayscale. |
| Users cannot reach the state in the image with a supported input. | Start in the running app. Use the same input and size that produced the failure. | Reach the state without extra help. Check what is visible before scrolling. |
| A reference supplies colors or shapes but loses the relation between action and result. | Name the useful relation. Try a different layout that preserves it. | Repeat the same task and data in both layouts. Prefer the layout with the clearer action and result. |

Reject a design for the task it fails. A list can help someone find a named item. A table can help compare fixed values. A strip can keep each channel's controls and state together. If more than one layout works, record when each fits. Judge legibility, proportion, and character separately from task success.

## Reject AI slop in working screens

Use **AI slop** to name a design failure, not to infer who made a screen. A card, a system font, or a purple gradient does not establish a failure. Name what the treatment makes harder to see, compare, or operate.

| Reject this failure | Change the design and check the result |
| --- | --- |
| **Interchangeable layout.** A dashboard template gives unrelated tools the same sidebar, summary row, and main panel. The task does not determine the arrangement. | Cover the product name and introductory copy in a review image. Identify the work object and its primary operation from what remains. If they are not apparent, arrange the screen around the object and use [the density the task needs](../visual-design/density-direction.md#choose-density-for-familiarity-and-frequency). |
| **Containers without a boundary.** Equal cards, nested boxes, pills, or icon tiles split items that users need to scan as a set. | Remove one layer of framing in a candidate. Use a shared axis, baseline, or separator for comparison. Keep a frame when it marks a separate target, a distinct object, or an actual boundary. |
| **Presentation copy in a work area.** A large title, an uppercase label, an introductory sentence, or a status badge repeats what the screen already shows. | Remove the duplicate. Use the space for another comparable item or a clearer relationship. Keep target identity, consequential advice, and the labels a first-time user needs before acting. |
| **Emphasis without a job.** Saturated badges, low-contrast metadata, display type, gradients, or shadows draw attention away from a value or action the user needs first. A new palette leaves that order unchanged. | Name what the user needs to notice first and what must recede. Remove one treatment at a time at actual size. Give selection, keyboard focus, and warning distinct roles. Preserve a shared reading order in grayscale. |
| **Ornamental data.** An oversized total, repeated value, or trend without a baseline fills space without helping the decision. | Show the comparison period, denominator, or threshold when it affects the reading. Use a stable scale when operators need to track change. Check empty, zero, and nonzero cases. |
| **A polished still.** A mockup shows controls, meters, and results that do not change together. A pulse, toast, or new heading substitutes for a change on the object. | Act on the object and watch its state, including while dragging or editing. Check that cancellation or Undo restores the right target. Sample data is fine. Unrelated animation is not feedback. |
| **Finishing defects in busy states.** Long names clip, rows drift off a common baseline, or a sticky panel covers an action. | Open an uneven, populated case. Inspect typography, alignment, and contrast at working size and minimum width. Keep readable values, reachable targets, and usable keyboard focus. |

Start with the failure that most interferes with the task. Compare a simpler candidate with the current screen and a real product that supports the same operation. Match the content, input, viewport, and task state. Do not approve a color swap or a new typeface if the same visual problem remains.

Compare [Muttoni's collected dashboards](https://mutto.fyi/posts/2026/10/ai-slop-ux/#dashboards) and [Impeccable's examples](https://impeccable.style/slop/) for repeated visual treatments. [Parth Garg's Uniqode redesign](https://parthgarg.com/uniqode/dashboard) keeps useful cards and adopts Inter while removing duplicate summaries and promotions. In [Aditya Raju's own reviews](https://softlight.com/blog/measuring-and-improving-ai-generated-ui-design), a list of familiar visual tells helped less than relevant examples and reviewing the rendered result.

## Redesign a worked example

Use the [four design passes](../SKILL.md#design-and-verify-a-task). Name the rule the example teaches and choose the action that exposes it. Use the actual work object and representative data. Do not replace the deciding state with explanatory copy.

When the brief calls for a full app example, map its workspaces and the routes between them. Build tasks that use more than one workspace. Let the reader start a task, commit a result, and resume unfinished work after an interruption. Record which workflows are out of scope before review.

For examples that must run without a build step, use plain HTML, CSS, and JavaScript. Split files by responsibility when that makes the code easier to follow. From a visible control, show where to find its event handler, the state it changes, and the code that displays the result.

Capture the original and revision at the same size and state. Inspect both at their display size. Replay a boundary case or likely wrong action and check one thing that must remain unchanged. If the revision fails, fix the cause and run the case again before replacing the preview.

Keep the action, expected result, and evidence with the example so a reader can repeat the check. A product that looks similar does not teach the rule if the deciding state is absent.

### Examples of a deciding cue

- **Live DJ:** Headphone cue changes the private feed. The audience output stays visible and unchanged.
- **One-time seat reservation:** Show which seats are adjacent and explain what a hold commits before confirmation.
- **Mixer fader:** The solid cap crosses both stereo meters during a drag. The whole instrument accepts input. When the cap recedes, the operator can read the meter again without a layout change.
- **Print proof:** Open the native select at the minimum width. A declared target height does not prove that the control can be reached or that its value is readable. See [Fold proof](../designbook/examples/index.html#app=fold-proof).
- **Spatial editing:** Change the camera, select the object in the 3D view, and make one edit. Check the linked view or measurement, then undo the edit without moving the camera.

### Compare with a reference

Choose a product for how well it supports the same task. Compare how users find the next action, see its result, and recover from a mistake. Use public documentation, demonstrations, or read-only views that show the actual operation. Do not place live holds, make bookings, or submit transactions to learn how the interface works. If you cannot tell whether an action changes live state, skip it.

Use sample data to test the choices, outcomes, and recovery in the example. Record what you observed in the reference separately from what you verified in the example. If a local example meets the brief, keep it even when live behavior is unverified. Do not claim parity for the unverified behavior.

Match the task, content type, and interaction state before comparing. Identify the domain convention that makes the action or result clear. Carry that convention into the example. Use sample data or a simulated backend when live input is not needed. Connect each control to the displayed result. When a trim changes the last frame, update the picture as well as the timecode. When the operator cancels, restore both. Do not add motion that is unrelated to the action.

[Rex's designer](https://x.com/almonk/status/2128782424326738428) compared pixels between the macOS app and its HTML twin before adding cinematic effects. Pixel differences locate drift in a replica. In an original design, compare the placement, hierarchy, and timing of the cues that guide the same decision.

Review one example at a time. Inspect the idle view, the active operation, and a wrong action at the intended viewing size. Reject the example if a generic layout hides a domain relationship, a visual cue states the wrong result, or an important state works only in the screenshot. Verify the operation separately. A passing behavior check does not establish visual quality.

### Report the evidence

For each finding, name the scope, reproduction steps, observed result, user impact, proposed change, and retest. Put incorrect commits, lost work, and inaccessible actions before visual polish.

When you delegate a redesign, give each design owner the user's task, the relevant guides, and the reasons for earlier design decisions or rejections. For a set of examples, record separately which ones opened, which passed visual review, and which passed task and recovery checks.

For a collection of app examples, assign each project manager the whole app. Have each manager read this skill, brief their contributors on the user's constraints and corrections, and arrange an independent check. Do not reduce the agreed scope when dividing the work. The person who accepts the work still operates the deciding interaction.

A fixed fixture cannot prove real-time readability. A browser walkthrough cannot prove that a new user recognizes an icon or that a target works well on physical hardware. Report these limits separately from the checks you ran.

![Music's two input meters are active even though its Broadcast route is broken.](../assets/studies/mixer.webp)

Compare the earlier mixer fixture [with Music's route open](../assets/studies/mixer-open.webp). At publication size, check whether the reader can identify the selected track and the meter source before reading the caption. In the current [Monitor mix](../designbook/examples/index.html#app=monitor-mix), select Music and focus **Music to Broadcast send**. Check that the outline stays distinct in both switch states.
