# Android · Choose a Material canonical layout from the task

Android's canonical layouts include list-detail, feed, and supporting pane. List-detail fits selecting an item to read its contents. A feed supports browsing many candidates. A supporting pane keeps tools or supplementary information available during the primary task. Adding a list simply because the window is wide can imply the wrong relationship.

![Reply on a large Android display with Inbox selected in a permanent navigation drawer beside message cards](../../assets/screenshots/android.webp)

The highlighted Inbox is a mailbox. The cards on the right are messages inside it. Keeping mailbox names visible makes switching folders cheap, but this screen still needs an explicit transition for opening one message. Sketch where Back should return. [Android Developers · Adaptive navigation codelab](https://developer.android.com/codelabs/basic-android-kotlin-compose-adaptive-navigation-for-large-screens)

**Example.** When browsing recordings, selection determines the playback detail. When editing markers against a waveform, the waveform is the primary task and the markers belong in a supporting pane. At narrow widths, show markers on demand while preserving playback position and the selected range.

**Device changes and Back.** Use the current app window to determine available width. Preserve selection IDs and drafts through folding and split-screen changes. Specify for each presentation whether system Back dismisses a supporting surface or returns from detail to the list.

**Check.** Open a detail, unfold, fold, then invoke system Back. Trace unsaved changes, scroll position, and TalkBack reading order. On a hinged device, verify that the hinge does not split essential controls.

[Android Developers · Canonical layouts](https://developer.android.com/develop/adaptive-apps/guides/canonical-layouts) · [Adaptive do's and don'ts](https://developer.android.com/develop/adaptive-apps/guides/adaptive-dos-and-donts)

## Calculate the usable regions on either side of a hinge

Consider a 720 dp window split into two 350 dp regions by a 20 dp occluding hinge. Suppose a prototype needs at least 400 dp for readable waveform editing and handles, and 240 dp for markers. Although 640 < 700, the waveform cannot fit on either side. Choosing two panes from total width alone can put an edit point under the hinge.

Use hinge bounds, orientation, isSeparating, and occlusionType to determine contiguous regions. A separating fold and an occluding hinge impose different constraints. First test whether a shorter visible time range enables precise editing on one side. If it does not, restructure the editor. Restore the same selected range when rotating or returning to a flat surface. [AndroidX FoldingFeature](https://developer.android.com/reference/androidx/window/layout/FoldingFeature)

**Compare prototypes.** A keeps both panes visible with a compressed waveform. B closes the marker list and zooms around the selected point. Ask users to choose the correct one of two known markers and move it to a specified time. Compare incorrect moves and trips back to the list alongside completion time. The mere presence of a fold does not justify one fixed layout.
