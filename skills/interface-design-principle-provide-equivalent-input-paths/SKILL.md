---
name: interface-design-principle-provide-equivalent-input-paths
description: "Use when a primary action depends on dragging, hover, a gesture, or another input that not every supported user can invoke. Provide a discoverable path to the same task result."
hide: true
---

# Provide equivalent input paths

With each supported input method, let the user reach the object, act, confirm the result, and recover. If a task depends on dragging or a complex gesture, provide another path to the same result.

- Keep accessible names, roles, values, and state tied to the actual control. Make focus visible, and let users move it without activating the control.
- A different input path can use a different interaction. For example, use a value field or keyboard steps to reach the same exact setting as a drag. Do not hide required feedback behind hover.
- Preserve the same action scope and recovery. Check text scaling, localization, and the applicable platform accessibility rules separately from pointer acquisition.

Complete the main task and a recovery with each relevant input. Verify the actual result, not just whether a control receives focus. Start from the same task state and check that the alternatives do not change a different object or commit at a different point without warning.

Use the [platform guides](../human-interface-design/designbook/guide-index.md#platform-and-host-guides) and [input and feedback](../human-interface-design/interaction/input-feedback.md) for device-specific details.
