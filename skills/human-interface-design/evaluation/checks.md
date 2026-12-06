# Diagnose an observed UI failure

Use these cases after [`skill:interface-design-workflow-evaluate`](../../interface-design-workflow-evaluate/SKILL.md) identifies a problem. A technique here addresses the observed failure, not every interface that uses a similar visual pattern.

## Reject a pattern for an observed failure

| Reject the design if | Try this | Check again |
| --- | --- | --- |
| Users lose the target between its control and the result. | Put the result beside the control, or keep the target and result visible across views. | In a mixer, mute one channel. Verify its send stops and adjacent sends do not change. |
| Selection, focus, and warning compete or depend on color alone. | Put each cue on the object it describes. Remove one accent at a time. | Show all three states at once. Identify each in the normal view and in grayscale. |
| Users cannot reach the state in the image with a supported input. | Start in the running app. Use the same input and size that produced the failure. | Reach the state without extra help. Check what is visible before scrolling. |
| A reference supplies colors or shapes but loses the relation between action and result. | Name the useful relation. Try a different layout that preserves it. | Repeat the same task and data in both layouts. Prefer the layout with the clearer action and result. |
| A warning names an object that did not cause the problem. | Attribute the warning to the object that caused it. If no single object caused a shared limit to be exceeded, show the warning at the shared level. | Change a different object. Check that the warning follows the cause rather than the currently selected object. |

Reject a design for the task it fails. A list can help someone find a named item. A table can help compare fixed values. A strip can keep each channel's controls and state together. If more than one layout works, record when each fits. Judge legibility, proportion, and character separately from task success.

## Reject AI slop in working screens

Use **AI slop** to name a design failure, not to guess who made a screen. A card, system font, or purple gradient is not evidence of failure on its own. Identify what the treatment makes harder to see, compare, or operate.

| Reject this failure | Change the design and check the result |
| --- | --- |
| **Interchangeable layout.** A dashboard template gives unrelated tools the same sidebar, summary row, and main panel. The task does not determine the arrangement. | Cover the product name and introductory copy in a review image. Identify the work object and its primary operation from what remains. If they are not apparent, arrange the screen around the object and use [the density the task needs](../visual-design/density-direction.md#choose-density-for-familiarity-and-frequency). |
| **Containers without a boundary.** Equal cards, nested boxes, pills, or icon tiles split items that users need to scan as a set. | Remove one layer of framing in a candidate. Use a shared axis, baseline, or separator for comparison. Keep a frame when it marks a separate target, a distinct object, or an actual boundary. |
| **Redundant interface elements.** Headers, helper text, badges, panels, or status copy repeat a fact or promote an implementation constraint. | Compare the same screen without the element. Keep it out if users can still identify the target, act, and recover. If a fact changes consent, a decision, or recovery, check that it appears once where it matters. Preserve accessible names and distinct action labels. |
| **Emphasis without a job.** Saturated badges, low-contrast metadata, display type, gradients, or shadows draw attention away from a value or action the user needs first. A new palette leaves that order unchanged. | Name what the user needs to notice first and what must recede. Remove one treatment at a time at actual size. Give selection, keyboard focus, and warning distinct roles. Preserve a shared reading order in grayscale. |
| **Ornamental data.** An oversized total, repeated value, or trend without a baseline fills space without helping the decision. | Show the comparison period, denominator, or threshold when it affects the reading. Use a stable scale when operators need to track change. Check empty, zero, and nonzero cases. |
| **A polished still.** A mockup shows controls, meters, and results that do not change together. A pulse, toast, or new heading substitutes for a change on the object. | Act on the object and watch its state, including while dragging or editing. Check that cancellation or Undo restores the right target. Sample data is fine. Unrelated animation is not feedback. |
| **Finishing defects in busy states.** Long names clip, rows drift off a common baseline, or a sticky panel covers an action. | Open an uneven, populated case. Inspect typography, alignment, and contrast at working size and minimum width. Keep readable values, reachable targets, and usable keyboard focus. |

Start with the failure that most hinders the task. Compare a simpler candidate with the current screen and a real product that supports the same operation. Match the content, input, viewport, and task state. If the same visual problem remains after changing colors or type, reject the change.

Compare [Muttoni's collected dashboards](https://mutto.fyi/posts/2026/10/ai-slop-ux/#dashboards) and [Impeccable's examples](https://impeccable.style/slop/) for repeated visual treatments. [Parth Garg's Uniqode redesign](https://parthgarg.com/uniqode/dashboard) keeps useful cards and adopts Inter while removing duplicate summaries and promotions. In [Aditya Raju's own reviews](https://softlight.com/blog/measuring-and-improving-ai-generated-ui-design), a list of familiar visual tells helped less than relevant examples and reviewing the rendered result.

![Music's two input meters are active even though its Broadcast route is broken.](../assets/studies/mixer.webp)

Compare the earlier mixer fixture [with Music's route open](../assets/studies/mixer-open.webp). At publication size, check whether the reader can identify the selected track and the meter source before reading the caption. In the current [Monitor mix](../designbook/examples/index.html#app=monitor-mix), select Music and focus **Music to Broadcast send**. Check that the outline stays distinct in both switch states.

## Check formatted values

Leave room for the longest supported value, including separators, sign, and unit. Account for padding and controls inside the field, such as a stepper or suffix.

Enter a representative value and a long one at each review size. Move focus away and read the complete value in the field itself. In a browser, compare a text input's `scrollWidth` with its `clientWidth` to look for overflow. Inspect number controls as well. Their spinners can cover text that otherwise fits. A duplicate value elsewhere does not compensate for clipped digits.
