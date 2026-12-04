# Foundations

## Start with the decisions users make

Write one task sentence with a done condition. For example, “Find the noisy source and mute only that channel while the current scene remains live.” Walk the path as a first-time user, then as someone repeating it under pressure. Distinguish navigation, selection, editing, and committing. Do not make one ambiguous click do all four.

| Principle | Apply when | Design move | Check |
| --- | --- | --- | --- |
| Recognition over recall | Several objects, modes, or steps compete for attention | Keep current scope, selection, and next action visible. Put units with values and labels with their controls. | Resume after an interruption without remembering a hidden mode. |
| Proximity and similarity | Many controls or values are scanned together | Use consistent alignment within a group and greater separation between groups. Distinguish similar-looking controls that act on different scopes. | Find the right control without reading every label. |
| Target acquisition | Actions are frequent, near each other, or used with touch | Increase effective hit area or spacing, reduce pointer travel, and put repeated actions close to the work. Treat Fitts's law as a tradeoff, not a fixed-size prescription. | Test mis-hits on the actual input device and size. |
| Choice and familiarity | The same menu serves both discovery and repetition | Group by task or object. Retain stable locations and make expert shortcuts learnable. Do not apply Hick–Hyman as a reason to hide a frequently compared option. | A novice can discover it and an expert can repeat it. |
| Progressive disclosure | Detail is useful only after a choice or for a minority of workflows | Hide configuration detail, not verification or state needed to prevent a wrong action. | Current selection, active mode, and material consequences are still visible. |
| Error prevention and recovery | Mistakes cost time or affect another person or live output | Prefer constraints, preview, or undo. Confirm an irreversible action when the effect cannot otherwise be made obvious or recovered. | Make the most likely mistake and complete recovery. |

## Specify a component as behavior

Record purpose and scope, role and name, visual and accessible state, value and units, supported input, focus entry/exit, when updates commit, validation, and recovery. For example, a gain field may display dB, accept a typed value, cancel on Escape, and commit a single undoable edit. The meter beside it is a readout, not an input.

Only design states that can occur. Distinguish empty from loading, partial from failed, disabled from read-only, stale from current, and local edits from committed state. Preserve useful context when a request fails or retries. If controls can be unavailable, explain why and provide a route to recovery where one exists.

## Make access part of the primary path

Expose a programmatic name, role, value, and state. Prefer semantic controls or platform accessibility APIs over drawing controls without semantics. Preserve readable contrast, visible focus, understandable keyboard order, non-color cues, and usable zoom or text scaling. Document a non-drag or non-gesture route when manipulation is essential. Communicate state transitions without announcing every sample of a meter. Test Japanese and long translated labels, bidirectional text where supported, localized decimal input, and reduced motion in the target environment.

Use the applicable platform guidance and web standard in context. Do not translate a CSS pixel threshold directly into iOS points, Android dp, or host editor pixels.

Sources: [NN/g usability heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/), [Apple accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility), and [WCAG 2.2](https://www.w3.org/TR/WCAG22/).
