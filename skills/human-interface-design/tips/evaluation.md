# Evaluate a UI change

Perform the task before judging how the interface looks. Record the browser or host, input method, viewport, and result. List any conditions you did not test.

| Check | What to do | What to record |
| --- | --- | --- |
| Task and state | Complete the main task. Make a likely mistake and recover. Interrupt a draft and resume it. | The target, result, wrong action, and recovery. |
| Input and accessibility | Use the supported keyboard, pointer, and touch paths. Check names, roles, values, focus, contrast, text scaling, and alternatives to dragging. | The input method and the exact action or cue that passes or fails. |
| Appearance and layout | Inspect the typical and minimum sizes. Test long text, relevant themes, and states that can appear together. | Matched images and the cue you could or could not find. |
| Host and real time | Reopen, resize, reconnect, or apply an external update when the task requires it. Use representative data for real-time work. | The host version, observed state, and limits of the fixture. |

Verify the launch method the user requires. If users open local HTML without a server, test from `file://`.

If the app must resume work after a layout or window switch, start an edit in the app before switching. When you return, check that the same item, draft, selection, and focus are in place. Enter the next input without clicking the editor again. Check that it reaches the intended control without committing work early.

## Agree on the design direction

1. Reuse the project's HTML design review shell or make a separate local HTML index. Add a preview with a name and an entry the user can open. Keep it out of production routes and assets. For a native target, use HTML to agree on the direction. An HTML preview cannot verify native behavior.
2. Show the main task with sample content at the intended size. Let the user perform the interaction that matters to the decision. Include the current design or a second candidate when the choice matters. Compare the same content, viewport, and task state. For a visual-only browser change, reuse the working interface if you can isolate the change. Switch candidates without clearing open windows, the selection, or drafts.
3. Open the preview in a browser before sharing it. Point out differences the user can see or try. Show, for example, how a control responds to a press, how a layer overlaps a window, or where focus returns. State what is simulated and what behavior must stay unchanged.
4. Share the HTML entry point and ask the user to choose a direction. Record the approved candidate, target platforms, and agreed constraints. Ask again before using the candidate on an unapproved platform or changing the approved direction. If the user requests changes, revise the preview and show it again. Wait for approval before editing production UI. Verify the implementation even if the user approved the preview.

## Reject a pattern for an observed failure

| Reject the design if | Try this | Check again |
| --- | --- | --- |
| Users lose the target between its control and the result. | Put the result beside the control, or keep the target and result visible across views. | In a mixer, mute one channel. Verify its send stops and adjacent sends do not change. |
| Selection, focus, and warning compete or depend on color alone. | Put each cue on the object it describes. Remove one accent at a time. | Show all three states at once. Identify each in the normal view and in grayscale. |
| Users cannot reach the state in the image with a supported input. | Start in the running app. Use the same input and size that produced the failure. | Reach the state without extra help. Check what is visible before scrolling. |
| A reference supplies colors or shapes but loses the relation between action and result. | Name the useful relation. Try a different layout that preserves it. | Repeat the same task and data in both layouts. Prefer the layout with the clearer action and result. |

Reject a design for the task it fails. A list can help someone find a named item. A table can help compare fixed values. A strip can keep each channel's controls and state together. If more than one layout works, record when each fits. Judge legibility, proportion, and character separately from task success.

## Reject AI slop in working screens

Use **AI slop** to name a design failure, not to guess who made a screen. A card, system font, or purple gradient is not evidence of failure on its own. Identify what the treatment makes harder to see, compare, or operate.

| Reject this failure | Change the design and check the result |
| --- | --- |
| **Interchangeable layout.** A dashboard template gives unrelated tools the same sidebar, summary row, and main panel. The task does not determine the arrangement. | Cover the product name and introductory copy in a review image. Identify the work object and its primary operation from what remains. If they are not apparent, arrange the screen around the object and use [the density the task needs](../visual-design/density-direction.md#choose-density-for-familiarity-and-frequency). |
| **Containers without a boundary.** Equal cards, nested boxes, pills, or icon tiles split items that users need to scan as a set. | Remove one layer of framing in a candidate. Use a shared axis, baseline, or separator for comparison. Keep a frame when it marks a separate target, a distinct object, or an actual boundary. |
| **Presentation copy in a work area.** A large title, an uppercase label, an introductory sentence, or a status badge repeats what the screen already shows. | Remove the duplicate. Use the space for another comparable item or a clearer relationship. Keep target identity, consequential advice, and the labels a first-time user needs before acting. |
| **Emphasis without a job.** Saturated badges, low-contrast metadata, display type, gradients, or shadows draw attention away from a value or action the user needs first. A new palette leaves that order unchanged. | Name what the user needs to notice first and what must recede. Remove one treatment at a time at actual size. Give selection, keyboard focus, and warning distinct roles. Preserve a shared reading order in grayscale. |
| **Ornamental data.** An oversized total, repeated value, or trend without a baseline fills space without helping the decision. | Show the comparison period, denominator, or threshold when it affects the reading. Use a stable scale when operators need to track change. Check empty, zero, and nonzero cases. |
| **A polished still.** A mockup shows controls, meters, and results that do not change together. A pulse, toast, or new heading substitutes for a change on the object. | Act on the object and watch its state, including while dragging or editing. Check that cancellation or Undo restores the right target. Sample data is fine. Unrelated animation is not feedback. |
| **Finishing defects in busy states.** Long names clip, rows drift off a common baseline, or a sticky panel covers an action. | Open an uneven, populated case. Inspect typography, alignment, and contrast at working size and minimum width. Keep readable values, reachable targets, and usable keyboard focus. |

Start with the failure that most hinders the task. Compare a simpler candidate with the current screen and a real product that supports the same operation. Match the content, input, viewport, and task state. If the same visual problem remains after changing colors or type, reject the change.

Compare [Muttoni's collected dashboards](https://mutto.fyi/posts/2026/10/ai-slop-ux/#dashboards) and [Impeccable's examples](https://impeccable.style/slop/) for repeated visual treatments. [Parth Garg's Uniqode redesign](https://parthgarg.com/uniqode/dashboard) keeps useful cards and adopts Inter while removing duplicate summaries and promotions. In [Aditya Raju's own reviews](https://softlight.com/blog/measuring-and-improving-ai-generated-ui-design), a list of familiar visual tells helped less than relevant examples and reviewing the rendered result.

## Redesign a worked example

Use the [four design passes](../SKILL.md#design-and-verify-a-task). State what the example teaches and choose an action that lets the reader see the result. Use the actual work object and representative data. Let readers reach the state instead of explaining what they would see.

For a full app example, list the workspaces and show how users move between them. Build tasks that span workspaces. Let the reader start a task, commit a result, and resume unfinished work after an interruption. Before review, record which workflows the example will not cover.

For an example that must run without a build step, use plain HTML, CSS, and JavaScript. Split files by responsibility if that makes the code easier to follow. Starting from a visible control, show where to find its event handler, the state it changes, and the code that displays the result.

Capture the original and revision at the same size and state. Inspect both at their display size. Replay an edge case or a likely mistake and verify one thing that must stay unchanged. If the revision fails, fix the cause and run the case again before replacing the preview.

Keep the action, expected result, and evidence with the example so a reader can repeat the check. Matching the product's appearance does not teach the rule if the reader cannot reach the state the rule applies to.

### Examples of a deciding cue

- **Live DJ:** Headphone cue changes the private feed. The audience output stays visible and unchanged.
- **One-time seat reservation:** Show which seats are adjacent and explain what a hold commits before confirmation.
- **Mixer fader:** The solid cap crosses both stereo meters during a drag. The whole instrument accepts input. When the cap recedes, the operator can read the meter again without a layout change.
- **Print proof:** Open the native select at the minimum width. A declared target height does not prove that the control can be reached or that its value is readable. See [Fold proof](../designbook/examples/index.html#app=fold-proof).
- **Spatial editing:** Change the camera, select the object in the 3D view, and make one edit. Check the linked view or measurement, then undo the edit without moving the camera.

### Compare with a reference

Choose a product that supports the same task well. Compare how users find the next action, see its result, and recover from a mistake. Use public documentation, demonstrations, or read-only views that show the operation. Do not place live holds, make bookings, or submit transactions to learn how the interface works. If you cannot tell whether an action changes live state, skip it.

Use sample data to test choices, outcomes, and recovery in the example. Distinguish what you observed in the reference from what you verified in the example. If the local example meets the brief, keep it even when you cannot verify live behavior. Do not claim that unverified behavior matches the reference.

Match the task, content type, and interaction state before comparing. Identify the domain convention that makes the action or result clear. Use that convention in the example. If the task does not need live input, use sample data or a simulated backend. Connect each control to the result it changes. When a trim changes the last frame, update the picture and the timecode. If the operator cancels, restore both. Add motion only when it relates to the action.

[Rex's designer](https://x.com/almonk/status/2128782424326738428) compared pixels between the macOS app and its HTML copy before adding cinematic effects. Pixel comparison shows where a copy differs from its reference. In an original design, compare the placement, prominence, and timing of the cues that guide the same decision.

Review one example at a time. At the intended viewing size, inspect the idle view, an active operation, and the result of a wrong action. Reject an example if its layout hides a relationship that matters in that domain, a cue shows the wrong result, or the user cannot reach an important state shown in a screenshot. Test the operation separately. Passing a behavior check does not verify the appearance.

### Report the evidence

For each finding, record what it affects, how to reproduce it, what happened, how it affects the user, how to fix it, and how to check the fix. Put incorrect commits, lost work, and inaccessible actions before appearance issues.

When you delegate a redesign, give each design owner the user's task, the relevant guides, and the reasons for earlier design decisions or rejections. For a set of examples, record separately which ones opened, which passed visual review, and which passed task and recovery checks.

For a collection of app examples, give each project manager responsibility for the whole app. Each manager must read this skill, explain the user's constraints and corrections to contributors, and arrange an independent check. Keep the agreed scope when dividing the work. Whoever accepts the work must perform the interaction that determines whether it passes.

A fixed fixture cannot prove real-time readability. A browser walkthrough cannot prove that a new user recognizes an icon or that a target works well on physical hardware. Report these limits separately from the checks you ran.

![Music's two input meters are active even though its Broadcast route is broken.](../assets/studies/mixer.webp)

Compare the earlier mixer fixture [with Music's route open](../assets/studies/mixer-open.webp). At publication size, check whether the reader can identify the selected track and the meter source before reading the caption. In the current [Monitor mix](../designbook/examples/index.html#app=monitor-mix), select Music and focus **Music to Broadcast send**. Check that the outline stays distinct in both switch states.
