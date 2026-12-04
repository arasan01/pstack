# Reading design decisions from real interfaces

Open an image for the publisher's explanation and full-size example. Each exercise tests how the documented pattern would work in your product. Images are served by their original sources.

## Windows · What must users remember when labels collapse?

| Expanded left pane | Compact left pane |
| --- | --- |
| <a href="https://learn.microsoft.com/en-us/windows/apps/design/controls/navigationview"><img width="300" alt="Expanded Microsoft NavigationView with destination names beside their icons" src="https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/images/displaymode-left.png"></a> | <a href="https://learn.microsoft.com/en-us/windows/apps/design/controls/navigationview"><img width="300" alt="The same NavigationView in compact mode with destination labels collapsed" src="https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/images/displaymode-leftcompact.png"></a> |

Compare the width of the leading pane with the space reclaimed for content. Collapsing labels gives the page more room, but similar icons still need a way to reveal their names. **Try it.** Ask a first-time user to find a destination in a narrow window, expand the pane, and identify the current page. [Windows design decisions](platforms/windows.md)

## KDE · Distinguish the current folder from the selected file in Dolphin

<a href="https://apps.kde.org/dolphin/"><img width="420" alt="KDE Dolphin with a Places panel for navigation and a file view for the contents of the current folder" src="https://cdn.kde.org/screenshots/dolphin/dolphin.png"></a>

Read Places, the current path, and the file selection in that order. Different regions answer “Where am I?” and “What will I change?” **Try it.** Select a file in folder A, then navigate to folder B through Places. Check that Rename cannot act on the file in A. [Designing for KDE](platforms/kde.md)

## Apple · Follow the two selections in Keynote

[Open Apple's Keynote walkthrough](https://support.apple.com/guide/keynote/change-the-working-view-tanae4979928/mac). Clicking a slide thumbnail in Navigator changes the slide on the canvas. Dragging the thumbnail changes slide order. Now select an object on the slide and inspect the target of the [Format inspector](https://support.apple.com/en-ca/guide/keynote/tan391376b09/mac). **Try it.** Can you change the inspector's target while keeping the slide selection? [Designing for macOS](platforms/macos.md)

## Android · Which selection changes the adjacent pane?

<a href="https://developer.android.com/develop/adaptive-apps/guides/canonical-layouts"><img width="380" alt="Official Android list-detail layout showing the relationship between a list item and the detail pane" src="https://developer.android.com/static/develop/ui/compose/images/layouts/adaptive/canonical-layouts/list-detail_wireframe.png"></a>

This Android layout diagram represents a relationship. Name both sides using actual objects in your app. “Recordings and the selected recording” fits list-detail. “Waveform under edit and its tools” has a different dependency. [Designing for Android](platforms/android.md)

## Audio · Match a graph handle to the parameter being edited

<a href="https://www.fabfilter.com/help/pro-q/using/eqdisplay"><img width="420" alt="FabFilter Pro-Q showing the frequency axis, editable band handles, and EQ response curve" src="https://www.fabfilter.com/help_pages/pro-q/images/eqdisplay@2x.jpg"></a>

Horizontal movement changes frequency. Moving a bell band vertically changes gain. A handle links a listening adjustment to the resulting change in the curve. **Try it.** Select one of two nearby bands, enter an exact value, and check which handle moves. [Designing DAW plugins](daw.md)

## OBS · What reaches the audience before and after a transition?

<a href="https://obsproject.com/kb/obs-studio-overview"><img width="420" alt="OBS Studio Mode displaying Preview and Program simultaneously in the official guide" src="https://i.imgur.com/rhS1Yjv.png?2"></a>

Prepare the next scene on the left and monitor current output on the right. **Try it.** Record both scene names after selecting a different preview and immediately after triggering Transition. Operators must be able to identify the current output even when the next scene is obvious. [Designing for OBS](obs.md)

## Material study · When does a key look pressed?

![Matched flat, raised satin, and pressed satin gain keys](../assets/key-light-study.svg)

Compare the upper rim and the contact shadow while holding the control shape constant. Trace the light direction, then distinguish physical travel from a persistent on/off value. [Lighting decisions and acceptance exercise](../visual-design/material-light.md)
