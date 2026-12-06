---
name: interface-design-principle-prioritize-decision-cues
description: "Use when deciding what should draw attention first or when color, contrast, type, icons, or emphasis compete. Keep readability and accessibility thresholds separate from visual priority."
hide: true
---

# Prioritize the cues for the next decision

Name what the user needs to notice first in each task state. Give that object or cue the strongest relevant emphasis. Keep secondary information readable without making it compete.

- Use placement, alignment, spacing, size, tone, and color together. Saturation can identify an app or make an urgent fault stand out. Do not spend it at equal strength on every label or card.
- Let selection, focus, and warnings coexist. Put each cue on the object it describes and do not rely on color alone to distinguish them. Retain labels or other cues when users cannot infer an icon's meaning and state.
- Measure minimum contrast on the rendered background, including translucency. Passing a contrast threshold does not establish that the most important item draws attention first.
- Remove a label, badge, count, panel, or divider if users can still identify the task, state, and grouping without it. Give each fact one visible cue in a view. Keep accessible names and labels that distinguish actions.
- Do not add a branding header with an invented app icon and the app name to a working screen. Start with the current document, workspace, or task, or go straight to the work if it needs no title. Keep app identity where it helps users find or distinguish the app, such as the launcher or the platform's title bar. Do not repeat it inside the app.
- Put implementation constraints in the specification or review entry. In a voice memo app, omit the **On this device** badge and a footer that repeats it. If microphone permission is denied, explain how to recover next to the recording action. Show consequences where the user needs to know them, such as before deleting a recording.

Compare matched idle, active, and error views at working size. Identify what attracts the eye first, then measure the readability of required elements separately. Try a less emphasized version while keeping the data and state fixed.

See [color and actual contrast](../human-interface-design/visual-design/color.md), [typography and icons](../human-interface-design/visual-design/typography-icons.md), and [appearance failure checks](../human-interface-design/evaluation/checks.md#reject-ai-slop-in-working-screens).
