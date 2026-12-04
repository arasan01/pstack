# OBS and live production

OBS Studio Mode exposes two views because preparing a scene and switching the live output are different actions. The operator can inspect and edit the preview before invoking a transition. Preserve that distinction even when a custom dock is much smaller than the main window.

![OBS Studio Mode showing Be Right Back on the left and a different live scene on the right](../assets/screenshots/obs.webp)

Read the two images before looking at Transition. An operator can prepare the break card while the audience still sees the other scene. Review a custom dock by asking what a scene-selection click would change at this instant. [OBS Project · Studio overview](https://obsproject.com/kb/obs-studio-overview)

| Decision | Use when | Design and verification |
| --- | --- | --- |
| Separate preview from program | Editing or selecting can affect a live audience | Name both states. Label the transition by its effect. Rehearse preview selection separately from edits to sources shared with program. Verify the affected object and actual output for each action. |
| Anchor actions to scope | A scene, source, filter, or output can be selected | Keep the target named next to its control. If the target disappears or changes in OBS, invalidate the pending action instead of silently retargeting it. |
| Monitor audio beside controls | Operators must identify a problem before acting | Keep source name, readout, mute state, and gain input distinct. Check silence, mute, clipping, and disconnected input separately. |
| Fit dock and properties to different tasks | The plugin has both live controls and infrequent setup | Expose time-sensitive monitoring and commands in the dock. Put per-source or per-filter settings in the host surface that owns them. Test narrow dock, floating, close and reopen. |

## Build the host contract before styling

Treat OBS as the source of truth for scene, output, and source state. If the host reports pending, stopped, reconnecting, unsupported, or missing target, show what actually happened instead of drawing a local toggle as the truth. For custom frontend docks, check the target OBS version, surfaces and UI-thread requirements in the frontend API. Test external changes made through OBS controls or hotkeys, not just changes originating from the plugin.

**Worked example.** An input-health dock monitors the current program sources and offers an explicit mute for one named source. Selecting a row does not mute it. A missing source is shown as unavailable rather than silent. The compact dock keeps program scope, source identity and mute visible, while diagnostics can move into details.

Sources: [OBS Studio Overview](https://obsproject.com/kb/obs-studio-overview), [Audio Mixer Guide](https://obsproject.com/kb/audio-mixer-guide), and [OBS Frontend API](https://docs.obsproject.com/reference-frontend-api).

## Studio Mode: scene items and shared sources

Suppose program scene A and standby scene B both reference the same Mic input. Selecting B in Preview leaves A on Program. Muting Mic acts on the shared source. A “preview only” label on a mute control in B would mislead the operator. OBS scene-item visibility and source mute act on different objects. [Scene API](https://docs.obsproject.com/reference-scenes) · [Source API](https://docs.obsproject.com/reference-sources)

| Dock command | Target | Evidence of success |
| --- | --- | --- |
| Select B as the next scene | Preview scene | The host reports B in Preview. Continue showing A on Program. |
| Hide a logo in B only | The scene item in B | Inspect the item's visibility. Observe any item using the same source in another scene separately. |
| Mute Mic | Shared source | Inspect source mute state. If the live route uses the input, indicate the live effect before the action. |
| Take B live | Host transition | Distinguish sending the request from transition completion. Read back the actual Program scene. |

**When to reject the design.** Side-by-side scene thumbnails alone do not reveal the shared Mic. If the dock cannot establish whether the live route shares the input, label the command “Mute input Mic” and avoid promising preview isolation. Rehearse with one pair of scenes that shares a source and another that uses independent sources. Record the audio before transitioning.
