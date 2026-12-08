# Pro workspace case studies

Use these workflows to decide what to try in your own app. The first column summarizes behavior from public manuals. The other columns explain why you might adapt the behavior and how to test your adaptation. The cases do not describe the products' internal implementation.

| Case and documented behavior | Why it helps | Transfer and check |
| --- | --- | --- |
| [OBS Studio Mode](https://obsproject.com/kb/obs-studio-overview) shows preview and program separately and provides a transition control. | The operator can prepare one scene and monitor the scene the audience sees. | In live control or publishing, provide an explicit action to make the prepared state live. In rehearsal, edit and change selection without committing. Verify that the live output does not change. |
| [Ableton Live](https://www.ableton.com/en/manual/automation-and-editing-envelopes/) shows automated controls and lets you return to automation after a manual override. | The same value can come from a manual edit or automation. The value alone does not tell you which source controls playback. | For scheduled or host-controlled values, show the active source. If users can resume automation, provide a clear action. Override the value, start playback, and resume automation. Check that the interface identifies the source at each step. |
| [FabFilter Pro-Q](https://www.fabfilter.com/help/pro-q/using/eqdisplay) shows bands in an interactive EQ display and provides detailed [band controls](https://www.fabfilter.com/help/pro-q/using/bandcontrols). | Dragging a band shows its effect in context. A field lets you enter the exact value again. | Pair a drag handle with an exact control for the same value and band. Set the value both ways. Check that the result, units, and undo behavior match. |
| [REAPER](https://www.reaper.fm/userguide/ReaperUserGuide716c.pdf#page=48) uses a matrix to show and edit routes between sources and destinations. | You can compare routes across a project without opening each track. | Use a matrix when people need to edit relationships. Keep source and destination labels identifiable while scrolling. Make route direction clear and provide an accessible way to edit connections. |
| [DaVinci Resolve Color](https://www.blackmagicdesign.com/products/davinciresolve/color) displays the picture, correction nodes, and scopes in one workflow. | You can compare the visual change, the node where you made it, and the measured result. | Put related views side by side when users need to compare an edit, its structure, and its measured effect. Change the selection and check that each view identifies the signal or object it displays. |
| [Blender areas](https://docs.blender.org/manual/en/latest/interface/window_system/areas.html) arrange editors in workspaces. Many shortcuts apply within a specific editor. | Editors can show the same data in layouts suited to different tasks. Editor-specific shortcuts can be faster but harder to predict. | Provide repeatable layouts, show which editor is active, and provide a reset. Try the same shortcut with focus or the pointer in different panes. Keep pointer-dependent shortcuts only if users can predict their target. |

## Analyze another app

1. Pick a real task. Capture the interface before, during, and after the task. Include one interruption. Record the platform, version, and input mode if you know them.
2. Identify the primary task, available commands, active context, output, and recovery path. Record the constraints and what the user can see when they make a decision.
3. Separate documented and observed behavior from inferences and proposals. A screenshot alone does not establish state ownership, accessibility, performance, or host behavior.
4. Identify one interaction you can adapt. State when it would be a poor fit. Write a test that would expose that mismatch.

![OBS Studio Mode with a break card in preview and another scene in program](../assets/screenshots/obs.webp)

The screenshot shows a break card in **Preview** and a different scene in Program. It does not show what changes when you select another scene. To check your own dock, select another scene and capture both monitors before the transition. Trigger the transition and capture both monitors again. [OBS Project](https://obsproject.com/kb/obs-studio-overview)
