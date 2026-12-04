# Reading design decisions from real interfaces

These compact screenshots are bundled with the skill. Compare one interaction at a time. Each credit links to the publisher’s full example. Screenshots belong to their respective publishers.

For working examples, browse [sixteen application families](workspace-families.md) or [twenty industry studies](industry-studio.md). The [local gallery](examples/index.html) includes 34 distinct apps. Beat grid and Cue desk belong to both routes.

## iOS · Navigate an outline without covering the text

![Keynote on iPhone with the selected slide above its editable outline](../assets/screenshots/ios.webp)

Follow the blue slide thumbnail into the outline below. Horizontal swiping can reveal another slide while the outline keeps the width it needs for typing. A tap on an outline row and a swipe across the thumbnails have different targets. [Apple · Keynote on iPhone](https://support.apple.com/guide/keynote-iphone/tan317e80e8c/ios) · [Platform decisions](platforms/ios.md)

## iPadOS · Keep the same edit visible across two panes

![Keynote on iPad with an outline on the left and a column of slide previews on the right](../assets/screenshots/ipados.webp)

Compare this with the iPhone example. The slide previews now form a column beside the text. Ask which slide should stay in view when the window narrows while someone is editing its third bullet. [Apple · Keynote on iPad](https://support.apple.com/guide/keynote-ipad/tan317e80e8c/ipados) · [Platform decisions](platforms/ipados.md)

## macOS · Trace a file selection into its editor

![CotEditor showing README.md selected in the file browser beside its Markdown source](../assets/screenshots/macos.webp)

Read the selected filename in the sidebar, then find it again in the window title. The row identifies the open document even when the insertion point moves far from the top of the text. Try hiding the sidebar and check which cue survives. [CotEditor · File Browser](https://coteditor.com/) · [Platform decisions](platforms/macos.md)

[Open Apple's Keynote walkthrough](https://support.apple.com/guide/keynote/change-the-working-view-tanae4979928/mac). Clicking a slide thumbnail in Navigator changes the slide on the canvas. Dragging the thumbnail changes slide order. Now select an object on the slide and inspect the target of the [Format inspector](https://support.apple.com/en-ca/guide/keynote/tan391376b09/mac). **Try it.** Can you change the inspector's target while keeping the slide selection? [Designing for macOS](platforms/macos.md)

## Windows · Compare the same destinations at two widths

| Expanded pane | Compact rail |
| --- | --- |
| ![Expanded NavigationView with labels](../assets/screenshots/windows-expanded.webp) | ![Compact NavigationView with the same icons](../assets/screenshots/windows-compact.webp) |

Compare the leading edge in both views. The rail saves horizontal space while keeping the icons in order. Cover the expanded view and try to name the third destination. Use that result to decide which labels must be recoverable. [Microsoft · NavigationView](https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/navigationview) · [Platform decisions](platforms/windows.md)

## KDE · Separate the current folder from a command target

![Dolphin with a Places sidebar, current path and grid of file thumbnails](../assets/screenshots/kde.webp)

Follow the path above the grid, then find Places on the left. Navigating to a place replaces the grid. Selecting a thumbnail sets a target inside it. Before enabling Rename, identify which item the command would affect. [KDE · Dolphin](https://apps.kde.org/dolphin/) · [Platform decisions](platforms/kde.md)

## Android · Follow the mailbox selection in Reply

![Reply on a large Android display with Inbox selected in a permanent navigation drawer beside message cards](../assets/screenshots/android.webp)

The highlighted Inbox is a mailbox. The cards on the right are messages inside it. Keeping mailbox names visible makes switching folders cheap, but this screen still needs an explicit transition for opening one message. Sketch where Back should return. [Android Developers · Adaptive navigation codelab](https://developer.android.com/codelabs/basic-android-kotlin-compose-adaptive-navigation-for-large-screens) · [Platform decisions](platforms/android.md)

For a proposed list-detail layout, name both sides using actual objects in your app. “Recordings and the selected recording” fits list-detail. “Waveform under edit and its tools” has a different dependency. [Designing for Android](platforms/android.md)

## Web · Separate the viewport from browser controls

![Firefox Responsive Design Mode showing a narrow Mozilla Hacks page within a wider browser window](../assets/screenshots/web.webp)

The page heading wraps inside the narrow viewport while the surrounding browser stays wide. When testing your own app, resize that viewport with an editor open and check whether the focused field, its label, and its save action remain reachable. [Mozilla · Responsive Design Mode](https://firefox-source-docs.mozilla.org/devtools-user/responsive_design_mode/) · [Platform decisions](web.md)

## OBS · Distinguish the prepared scene from live output

![OBS Studio Mode showing Be Right Back on the left and a different live scene on the right](../assets/screenshots/obs.webp)

Read the two images before looking at Transition. An operator can prepare the break card while the audience still sees the other scene. Review a custom dock by asking what a scene-selection click would change at this instant. [OBS Project · Studio overview](https://obsproject.com/kb/obs-studio-overview) · [Platform decisions](obs.md)

## DAW plugins · Read one band against the combined response

![FabFilter Pro-Q EQ display with multiple filter nodes, a spectrum and a band popover](../assets/screenshots/daw.webp)

Follow a single node to its frequency on the horizontal axis. Compare the colored band with the combined curve where neighboring bands overlap. A precise parameter edit should leave the selected node identifiable even when the spectrum is moving. [FabFilter · EQ display](https://www.fabfilter.com/help/pro-q/using/eqdisplay) · [Platform decisions](daw.md)

## Material study · When does a key look pressed?

![Matched flat, raised satin, and pressed satin gain keys](../assets/key-light-study.svg)

Compare the upper rim and the contact shadow while holding the control shape constant. Trace the light direction, then distinguish physical travel from a persistent on/off value. [Lighting decisions and acceptance exercise](../visual-design/material-light.md)

## Original interface studies

These rendered examples isolate one decision at a time. Their dimensions and state labels belong to the examples.

### Channel selection and keyboard focus

![Music selected in a three-channel mixer, with focus on Muted and Music named in the inspector](../assets/studies/mixer.webp)

Identify the row, the focused button, and the signal source independently. [Design decisions](design-md.md)

### Reflow without splitting a pair

![Wide and narrow time range inspectors keeping the same two time values side by side](../assets/studies/inspector.webp)

Find the same two endpoints after the label moves. [Design decisions](../visual-design/composition.md)

### Precision across inputs

![Pointer and touch editors for the same EQ band, both set to 1,250 Hz](../assets/studies/frequency.webp)

Compare the paths for stepping a value and entering an exact frequency. [Design decisions](../interaction/input-feedback.md)

### Pending signal routes

![Source-by-destination matrix with Mic 2 to Broadcast pending while other routes remain on or off](../assets/studies/routing.webp)

Follow one source to one destination while confirmation is outstanding. [Design decisions](../components/patterns.md)

### Recovery without retyping

![Rename form before saving and after a connection failure with Room tone 02 retained and Retry available](../assets/studies/rename.webp)

Compare the draft and the available action before and after a failed save. [Design decisions](../interaction/states.md)

## Visual presentation comparisons

These original studies hold the underlying content constant within each comparison except where the variable itself changes, as in the palette study. Open the accompanying chapter for the decision, alternatives, and review task.

### Color roles and palette construction

![A selected input retains its warning and focus ring across themes](../assets/appearance/themes.webp)

[Color roles and palette construction decisions](../visual-design/color.md)

### Typography and icons

![Equal and differentiated type roles for recording metadata](../assets/appearance/type.webp)

[Typography and icons decisions](../visual-design/typography-icons.md)

### Density and art direction

![Same channel peaks in stacked cards and a comparison table](../assets/appearance/density.webp)

[Density and art direction decisions](../visual-design/density-direction.md)

### Data presentation

![A temperature trace with and without a break at missing observations](../assets/appearance/signal.webp)

[Data presentation decisions](../visual-design/data-display.md)

### Motion and continuity

![A selected recording retains its identity after a queue reorder](../assets/appearance/motion.webp)

[Motion and continuity decisions](../visual-design/motion.md)

### Sequential and diverging color

![Teal buffer-use scale and signed gain-trim scale](../assets/appearance/palettes.webp)

[Sequential and diverging color decisions](../visual-design/color.md)

### Labeling commands

![Three file commands with and without verbs](../assets/appearance/icons.webp)

[Labeling commands decisions](../visual-design/typography-icons.md)

### Archive and console directions

![A warm title-led archive and a dark time-led console](../assets/appearance/direction.webp)

[Archive and console directions decisions](../visual-design/density-direction.md)

### Accent area and meaning

![Colored channel badges compared with a single state accent](../assets/appearance/accent.webp)

Find the armed channel in each view. [Accent decisions](../visual-design/color.md#control-the-area-and-intensity-of-an-accent)

## Interruption during a bulk move

![Original receipt identity retained when an update removes one of two selected items](../assets/library/stale.webp)

The May 12 receipt has disappeared. A newly inserted May 15 receipt has the same amount and merchant. Follow the [runnable search, review and recovery case](receipt-library.md) to see why restoring two checked rows would give the wrong result.
