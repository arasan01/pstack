# OBS and live production

OBS Studio Mode exposes two views because preparing a scene and switching the live output are different actions. The operator can inspect and edit the preview before invoking a transition. Preserve that distinction even when a custom dock is much smaller than the main window.

| Decision | Use when | Design and verification |
| --- | --- | --- |
| Separate preview from program | Editing or selecting can affect a live audience | Name both states. Label the transition by its effect. Rehearse editing and canceling with a local scene and verify that program remains unchanged. |
| Anchor actions to scope | A scene, source, filter, or output can be selected | Keep the target named next to its control. If the target disappears or changes in OBS, invalidate the pending action instead of silently retargeting it. |
| Monitor audio beside controls | Operators must identify a problem before acting | Keep source name, readout, mute state, and gain input distinct. Check silence, mute, clipping, and disconnected input separately. |
| Fit dock and properties to different tasks | The plugin has both live controls and infrequent setup | Expose time-sensitive monitoring and commands in the dock. Put per-source or per-filter settings in the host surface that owns them. Test narrow dock, floating, close and reopen. |

## Build the host contract before styling

Treat OBS as the source of truth for scene, output, and source state. If the host reports pending, stopped, reconnecting, unsupported, or missing target, show what actually happened instead of drawing a local toggle as the truth. For custom frontend docks, check the target OBS version, surfaces and UI-thread requirements in the frontend API. Test external changes made through OBS controls or hotkeys, not just changes originating from the plugin.

**Worked example.** An input-health dock monitors the current program sources and offers an explicit mute for one named source. Selecting a row does not mute it. A missing source is shown as unavailable rather than silent. The compact dock keeps program scope, source identity and mute visible, while diagnostics can move into details.

Sources: [OBS Studio Overview](https://obsproject.com/kb/obs-studio-overview), [Audio Mixer Guide](https://obsproject.com/kb/audio-mixer-guide), and [OBS Frontend API](https://docs.obsproject.com/reference-frontend-api).
