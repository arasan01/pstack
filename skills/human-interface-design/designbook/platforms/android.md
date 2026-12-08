# Android · Choose a Material canonical layout from the task

Choose a Material layout based on the task. Use list-detail when people select an item to read its contents. Use a feed when they browse many items. Use a supporting pane when they need tools or reference information alongside the main task. A wide window does not, on its own, call for a list.

![Reply on a large Android display with Inbox selected in a permanent navigation drawer beside message cards](../../assets/screenshots/android.webp)

In Reply, the highlighted **Inbox** identifies the current mailbox. The cards show its messages, and the visible folder names let people switch mailboxes. Opening a message is a separate navigation step. Decide where system **Back** takes the user when a message is open. [Android Developers · Adaptive navigation codelab](https://developer.android.com/codelabs/basic-android-kotlin-compose-adaptive-navigation-for-large-screens)

**Recording example.** When people browse recordings, the playback detail shows the selected recording. When people edit markers against a waveform, make the waveform the main view and use the marker list to support the edits. At narrow widths, show markers on demand. Keep the playback position and selected range when the list opens or closes.

**Window changes and Back.** Base the layout on the current app window width. Keep selection IDs and drafts when the device folds or the app enters or leaves split screen. For each layout, specify whether system **Back** closes the supporting pane or returns from detail to the list.

**Retest after a window change.** Open an item. Unfold and refold the device, then invoke system **Back**. After each step, check whether the app retains unsaved changes and scroll position. Check the TalkBack reading order in both layouts. On a hinged device, verify that no essential control spans the hinge.

[Android Developers · Canonical layouts](https://developer.android.com/develop/adaptive-apps/guides/canonical-layouts) · [Adaptive do's and don'ts](https://developer.android.com/develop/adaptive-apps/guides/adaptive-dos-and-donts)

## Calculate the usable regions on either side of a hinge

A 20 dp occluding hinge divides a 720 dp window into two 350 dp regions. Suppose the waveform and its editing handles need at least 400 dp, and the marker list needs 240 dp. The two panes need only 640 dp in total, but neither region can fit the waveform. A layout based on total width alone can put an edit point under the hinge.

Use the hinge bounds, orientation, `isSeparating`, and `occlusionType` to find the contiguous regions. A separating fold and an occluding hinge impose different constraints. First, test whether showing a shorter time range allows precise edits within one region. If that does not work, restructure the editor. Restore the selected range after rotation or after the device returns to a flat posture. [AndroidX FoldingFeature](https://developer.android.com/reference/androidx/window/layout/FoldingFeature)

**Compare the layouts.** In prototype A, keep both panes visible and compress the waveform. In prototype B, close the marker list and zoom around the selected point. In each layout, ask users to find a specified marker among two known markers and move it to a specified time. Compare incorrect moves, returns to the marker list, and completion time. Use those results to choose which layout fits the task. Do not assign one layout to every fold.
