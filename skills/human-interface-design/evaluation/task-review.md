# Evaluate a real task

Ask the participant to locate the noisy input in a 16-channel broadcast, mute only that input, and then restore it. Include two inputs with the same name and one disconnected input. Record how long the task takes, which unintended targets the participant acts on, how they check what is live, and how they recover from mistakes.

| Stage | What to record |
| --- | --- |
| Set up the task | Record the OS, host, input method, window dimensions, scale, fixture, and success criteria. |
| Observe the task | Mark where the user hesitates, what is visible there, and when they need help. Record what they expect and what happens. |
| Vary the conditions | Where relevant, repeat with keyboard only, larger text, a narrow window, or an interruption. Note what changes. |
| Assess the result | Record the reproduction steps and user impact. List the suspected cause, proposed fix, and conditions for the retest separately from what you observed. |

Use screenshots to document visual hierarchy. Record the interaction to show how the app handles input, where focus moves, how the user recovers, and how the host responds. For inspection without participants, use [the evaluation workflow](../../interface-design-workflow-evaluate/SKILL.md).

## Break the assumption behind a passing task

Matching totals do not establish that two records describe the same purchase. In the [Receipt library walkthrough](../designbook/receipt-library.md), keep the Elm purchase with the different printed time. Confirm the copy with the same printed receipt number, then restore it from **Submission history**. Check which item ID each action changes. A restored row count alone cannot prove that the right receipt came back. If an action affects the wrong record, record the state on either side of the action before changing spacing, color, or copy.

## Measure color contrast

Use the [contrast calculator](../scripts/contrast.mjs) to compare two opaque sRGB colors against the AA threshold for normal-size text. For example, run `node skills/human-interface-design/scripts/contrast.mjs 767676 ffffff`. For transparency, images, or gradients, sample the composited background. Use the applicable contrast criteria for large text and nontext controls. [WCAG 2.2 · Contrast Minimum](https://www.w3.org/TR/WCAG22/#contrast-minimum).

![Rename form before saving and after a connection failure with Room tone 02 retained and Retry available](../assets/studies/rename.webp)

Give the participant a rename task. Interrupt the save, then restore connectivity. When the save fails, compare the screen with the right-hand example. Check whether the participant can identify the unsaved draft and choose **Retry**. After the retry succeeds, reopen the item and check that it shows the new name.
