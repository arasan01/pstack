# Mobile and adaptive layouts

Build around the task, current window, and available input, not a device name. A foldable can be narrow, wide, or split during one task.

1. Define the smallest window in which the main task must work, then sketch where navigation, content, and detail go with more space. On narrow screens a list and detail can be separate destinations. On wider screens showing both can support repeated comparison. Preserve selection, edits, focus where practical, and navigation meaning during resize or fold changes.
2. Use the platform's navigation and back conventions. On iOS and iPadOS, account for safe areas and Dynamic Type. On Android, account for system insets, back behavior, and Android adaptive layout guidance. Match the existing app's components without confusing their visual skin with system interaction expectations.
3. Keep the primary action reachable when it matters. Leave room for the software keyboard, system gestures, and adjacent targets. Gesture shortcuts should augment a visible path. On tablets and foldables also consider mouse, trackpad, and keyboard.
4. Design for interruptions. Preserve a draft when the app backgrounds or a detail pane collapses. Make retry distinct from resubmission when an action may have succeeded. Do not rely on a disappearing toast to explain an unresolved problem.

**Worked example.** A mobile scene manager can show a list → scene detail on a phone and list + detail on an unfolded device. Renaming a scene should preserve the same scene ID and draft in both layouts. If a live switch is available, keep it separate from selecting a scene to edit, even on the smaller layout.

**Check.** Open a detail, enter an unsaved value, change width, show the keyboard, then navigate back. Test large text, localized labels, touch, and keyboard navigation where supported. If controls move or collapse, the active draft and visible feedback must remain discoverable.

Sources: [Apple HIG layout](https://developer.apple.com/design/human-interface-guidelines/layout), [Android adaptive apps](https://developer.android.com/develop/adaptive-apps), and [Material Design 3](https://m3.material.io/).
