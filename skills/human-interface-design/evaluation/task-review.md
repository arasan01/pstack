# Evaluate a real task

Ask the participant to locate the noisy input in a 16-channel broadcast, mute only that input, and then restore it. Include two inputs with the same name and one disconnected input. Record elapsed time, any wrong-target actions, how the participant checks what is live, and what they do to recover from mistakes.

| Stage | What to record |
| --- | --- |
| Set up the task | Record the OS, host, input method, window dimensions, scale, fixture, and success criteria. |
| Observe the task | Mark where the user hesitates, what is visible there, and when they need help. Record what they expect and what happens. |
| Vary the conditions | Where relevant, repeat with keyboard only, larger text, a narrow window, or an interruption. Note what changes. |
| Assess the result | Record the reproduction steps and user impact. List the suspected cause, proposed fix, and conditions for the retest separately from what you observed. |

Use screenshots to document visual hierarchy. Record the interaction to show input handling, focus, recovery, and host integration. [Review checks](../tips/evaluation.md).

## Break the assumption behind a passing task

Matching totals do not establish that two records describe the same purchase. In the [Receipt library walkthrough](../designbook/receipt-library.md), keep the separately timed Elm purchase, confirm the copy with the same printed receipt number, then restore the copy from **Submission history**. Check which item ID each action changes. A restored row count alone cannot prove that the right receipt came back. If the wrong record changes, record the transition before changing spacing, color, or copy.

## Measure color contrast

Use the [contrast calculator](../scripts/contrast.mjs) to compare two opaque sRGB colors against the AA threshold for normal-size text. For example, run `node skills/human-interface-design/scripts/contrast.mjs 767676 ffffff`. For transparency, images, or gradients, sample the composited background. Use the applicable contrast criteria for large text and nontext controls. [WCAG 2.2 · Contrast Minimum](https://www.w3.org/TR/WCAG22/#contrast-minimum).

![Rename form before saving and after a connection failure with Room tone 02 retained and Retry available](../assets/studies/rename.webp)

Give the participant a rename task. Interrupt the save, then restore connectivity. When the save fails, compare the screen with the right-hand example. Check whether the participant can identify the unsaved draft and choose **Retry**. After the retry succeeds, reopen the item and check that the new name persisted.
