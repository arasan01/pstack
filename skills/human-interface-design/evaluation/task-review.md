# Evaluate a real task

**Example task.** Locate noise in a 16-channel broadcast, mute only that input, and restore it. Include two inputs with the same name and one disconnected input. Observe wrong-target actions, checks of live state, and steps to recover as well as elapsed time.

| Stage | What to record |
| --- | --- |
| Before | OS and host, input method, window dimensions and scale, fixture, and success criteria |
| During | Where the user hesitated, what they could see there, when help became necessary, and expected versus actual results |
| Vary conditions | Repeat with keyboard only, enlarged text, a narrow window, or resumption after interruption as applicable |
| Assess | Reproduction steps, user impact, suspected cause, proposed fix, and retest conditions. Separate observation from inference. |

Screenshots establish visual hierarchy. Input handling, focus, recovery, and host integration require an interaction record. [Review checks](../tips/evaluation.md)

## Measure color contrast

The [contrast calculator](../scripts/contrast.mjs) measures two opaque sRGB colors and compares their ratio with the AA threshold for normal-size text. Run `node skills/human-interface-design/scripts/contrast.mjs 767676 ffffff`. For transparency, images, and gradients, sample the composited background. Judge large text and nontext controls against their applicable criteria. [WCAG 2.2 · Contrast Minimum](https://www.w3.org/TR/WCAG22/#contrast-minimum)
