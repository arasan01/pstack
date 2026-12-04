# Evaluate a real task

**Example task.** Locate noise in a 16-channel broadcast, mute only that input, and restore it. Include two inputs with the same name and one disconnected input. Observe wrong-target actions, checks of live state, and steps to recover as well as elapsed time.

| Stage | What to record |
| --- | --- |
| Before | OS and host, input method, window dimensions and scale, fixture, and success criteria |
| During | Where the user hesitated, what they could see there, when help became necessary, and expected versus actual results |
| Vary conditions | Repeat with keyboard only, enlarged text, a narrow window, or resumption after interruption as applicable |
| Assess | Reproduction steps, user impact, suspected cause, proposed fix, and retest conditions. Separate observation from inference. |

Screenshots establish visual hierarchy. Input handling, focus, recovery, and host integration require an interaction record. [Review checks](../tips/evaluation.md)

## Break the assumption behind a passing task

In a bulk move, a count of two after resuming can conceal a substituted object. Insert a look-alike ahead of the selected row, remove the original during review, and assert the two exact identities at the destination. Repeat with one read-only item and verify both folders after undo. The [receipt-library walkthrough](../designbook/receipt-library.md) supplies a runnable fixture and expected outcomes. Capture the wrong transition before adjusting spacing, color, or copy.

## Measure color contrast

The [contrast calculator](../scripts/contrast.mjs) measures two opaque sRGB colors and compares their ratio with the AA threshold for normal-size text. Run `node skills/human-interface-design/scripts/contrast.mjs 767676 ffffff`. For transparency, images, and gradients, sample the composited background. Judge large text and nontext controls against their applicable criteria. [WCAG 2.2 · Contrast Minimum](https://www.w3.org/TR/WCAG22/#contrast-minimum)

![Rename form before saving and after a connection failure with Room tone 02 retained and Retry available](../assets/studies/rename.webp)

Give the participant a rename task, interrupt the save, and restore connectivity. Compare their screen with the right-hand state. Record whether they can identify the unsaved draft and complete the retry, then reopen the item to verify persistence.
