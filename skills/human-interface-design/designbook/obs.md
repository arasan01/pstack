# OBS and live production

Preparing a scene and switching the live output are separate actions. In OBS Studio Mode, operators inspect and edit the Preview scene before requesting a transition to Program. Preserve the distinction between Preview and Program even in a dock much smaller than the main OBS window.

![OBS Studio Mode showing Be Right Back on the left and a different live scene on the right](../assets/screenshots/obs.webp)

In the screenshot, the operator can prepare the **Be Right Back** scene on the left while the audience still sees the scene on the right. Check what selecting a scene in your dock changes before the operator uses **Transition**. Edits to a source shared with Program need a separate check. [OBS Project · Studio overview](https://obsproject.com/kb/obs-studio-overview)

| Decision | Use when | Design and verification |
| --- | --- | --- |
| Separate Preview from Program | Selecting or editing a scene can affect a live audience. | Name both views and label the transition by its effect. Rehearse scene selection separately from edits to shared sources. For each action, check what changed and what the audience would receive. |
| Name each command's target | The operator can select a scene, source, filter, or output. | Name the target beside the control. If the target disappears or changes in OBS, cancel the pending action. Do not switch it to a different target. |
| Place audio readouts beside controls | Operators need to identify a problem before acting. | Distinguish the source name, readout, mute state, and gain control. Check silence, mute, clipping, and a disconnected input separately. |
| Put live controls and setup in different places | The plugin has time-sensitive controls and infrequent setup tasks. | Put monitoring and time-sensitive commands in the dock. Put source and filter settings in the corresponding OBS settings view. Test the dock at a narrow width and when floating. Close it and reopen it. |

## Build the host contract before styling

Use the state OBS reports for scenes, outputs, and sources. If OBS reports that an action is pending or unsupported, an output is stopped or reconnecting, or a target is missing, show that state. Do not show a local toggle as if OBS had confirmed the action. For custom frontend docks, check the frontend API for the target OBS version, supported UI locations, and UI-thread requirements. Test changes made through OBS controls and hotkeys as well as changes made through the plugin.

**Input-health dock example.** Monitor the sources in the current Program scene. Offer a **Mute** control for one named source. Selecting its row does not mute it. Show a missing source as unavailable, not silent. At narrow widths, keep the Program scope, source name, and **Mute** visible. Move diagnostics to a detail view if they need more room.

Sources: [OBS Studio Overview](https://obsproject.com/kb/obs-studio-overview), [Audio Mixer Guide](https://obsproject.com/kb/audio-mixer-guide), and [OBS Frontend API](https://docs.obsproject.com/reference-frontend-api).

## Studio Mode: scene items and shared sources

Suppose Program scene A and standby scene B share the **Mic** input. Selecting B in Preview leaves A on Program. Muting **Mic** acts on the shared source, not on the scene item in B. Do not call the mute control "preview only." In OBS, scene-item visibility acts on the item, whereas mute acts on the source. [Scene API](https://docs.obsproject.com/reference-scenes) · [Source API](https://docs.obsproject.com/reference-sources)

| Dock command | Target | Evidence of success |
| --- | --- | --- |
| Select B as the next scene. | Preview scene | Verify that OBS reports B in Preview and A remains on Program. |
| Hide a logo only in B. | The scene item in B | Check the item's visibility in B. Check any item that uses the same source in another scene separately. |
| Mute **Mic**. | Shared source | If the live route uses **Mic**, show the live effect before the operator mutes it. Then check the source's mute state. |
| Take B live. | Host transition | Treat the request and transition completion as separate events. Read the actual Program scene from OBS. |

Scene thumbnails alone do not show that A and B share **Mic**. If the dock cannot tell whether the live route uses the input, label the command **Mute input Mic**. Do not promise that mute affects only Preview.

**Retest before the transition.** Rehearse with two scenes that share an input. Repeat with two scenes that use independent inputs. Record the audio before transitioning in each rehearsal.
