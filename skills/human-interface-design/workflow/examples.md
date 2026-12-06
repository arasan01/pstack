# Build a worked example

A worked example teaches a design decision through a task the reader can perform. A full-app example must show the workflow across workspaces, not just isolated controls.

## Compare with a reference

Choose a product that supports the same task well. Compare how users find the next action, see its result, and recover from a mistake. Match the task, content type, and state before comparing. Identify the convention that makes the action or result clear.

Use public documentation, demonstrations, or read-only views that show the operation. Do not place live holds, make bookings, or submit transactions to learn how an interface works. Skip any action if you cannot tell whether it changes live state. Distinguish what you observed from what is documented or unknown.

[Rex's designer](https://x.com/almonk/status/2128782424326738428) compared pixels between the macOS app and its HTML copy before adding cinematic effects. Pixel comparison shows where a copy differs from its reference. In an original design, compare the placement, prominence, and timing of the cues that guide the same decision.

## Design a task the reader can perform

Use the [four design passes](design.md#work-through-four-design-passes). Name the rule the example teaches and the action that exposes it. Use the actual work object and representative data. Let the reader reach the state rather than describing what they would see.

For a full app, list the workspaces and how users move between them. Build tasks that span workspaces. Let readers start a task, commit a result, and resume unfinished work after an interruption. Record which workflows are out of scope before review.

Use sample data or a simulated backend when the task does not need live input. Connect controls to their results. When a trim changes the last frame, update the picture and the timecode. If the operator cancels, restore both. Add motion only when it relates to the action.

If the example must run without a build step, use plain HTML, CSS, and JavaScript. Split files by responsibility when that helps readers trace a visible control to its handler, the state it changes, and the result it displays. If readers launch it locally without a server, verify that entry point.

For a new design or a redesign that changes the look or feel, follow the [HTML preview and approval procedure](design.md#agree-on-the-design-direction) before editing the version readers use.

### Examples of a deciding cue

- **Live DJ:** Headphone cue changes the private feed. The audience output stays visible and unchanged.
- **One-time seat reservation:** Show which seats are adjacent and explain what a hold commits before confirmation.
- **Mixer fader:** The solid cap crosses both stereo meters during a drag. The whole instrument accepts input. When the cap recedes, the operator can read the meter again without a layout change.
- **Print proof:** Open the native select at the minimum width. A declared target height does not prove that the control is reachable or its value readable. See [Fold proof](../designbook/examples/index.html#app=fold-proof).
- **Spatial editing:** Change the camera, select the object in the 3D view, and make one edit. Check the linked view or measurement, then undo the edit without moving the camera.

## Assign and accept a collection

Give each design owner the user's task, the relevant guides, and the reasons for earlier design decisions or rejections. For a collection of full apps, give each project manager responsibility for the whole app. Each manager must read this skill, brief contributors on the user's constraints and corrections, and arrange an independent check. Keep the agreed scope when dividing the work. Whoever accepts the work must perform the interaction that determines whether it passes.

Review examples one at a time using the [evaluation checks](../evaluation/checks.md). Compare the original and revision at the same size and state. Inspect each idle view, an active operation, and the result of a wrong action at the intended viewing size. Reject an example that hides a domain relationship, shows the wrong result, or depicts a state the reader cannot reach. Replay an edge case or likely mistake and verify one thing that must stay unchanged. If the revision fails, fix the cause and repeat the check before replacing the preview.

Record separately which examples opened, passed visual review, and passed task and recovery checks. Keep the action, expected result, and evidence with each example so readers can repeat the check. Record what you verified locally separately from what you observed in the reference. Keep a local example that meets the brief even when live behavior is unverified, and do not claim that the unverified behavior matches.
