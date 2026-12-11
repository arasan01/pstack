---
version: alpha
name: Frosted Dock
description: Pearl window chrome with distinct places to launch, find, resume, and place studies.
colors:
  primary: "#174cc3"
  ink: "#182031"
  muted: "#414d63"
  mobile-ground: "#24325d"
  mobile-surface: "#edf1fa"
  field: "#f8faff"
  field-edge: "#697895"
  mark-running: "#0065de"
  placement-selected: "#ffffff"
  placement-proposed: "#ffffff"
  mobile-hover: "#dce4f7"
  desktop-hover: "rgb(255 255 255 / 0.38)"
  desktop-selected: "rgb(255 255 255 / 0.65)"
  desktop-edge: "rgb(26 36 65 / 0.26)"
  desktop-shelf-solid: "#eef1f8"
  desktop-shelf-acrylic: "rgb(236 240 255 / 0.45)"
  desktop-active-rail-acrylic: "rgb(243 246 252 / 0.69)"
typography:
  desktop-chrome:
    fontFamily: "system-ui, sans-serif"
    fontSize: 13px
    lineHeight: 1.4
  home-label:
    fontFamily: "system-ui, sans-serif"
    fontSize: 0.75rem
    fontWeight: 550
    lineHeight: 1.2
  search-input:
    fontFamily: "system-ui, sans-serif"
    fontSize: 1rem
rounded:
  dock: 36px
  search-sheet: 32px
  running-preview: 22px
  home-target: 16px
  search-input: 22px
  desktop-window: 15px
spacing:
  home-header: 68px
  home-grid-gap: 6px
  dock-gap: 6px
  dock-padding: 12px
  app-mark-box: 60px
  home-tile-min-height: 88px
  dock-tile-min-height: 60px
  touch-control: 44px
  search-result-min-height: 64px
  desktop-shelf: 58px
components:
  dock:
    rounded: "{rounded.dock}"
    padding: "{spacing.dock-padding}"
  search-field:
    rounded: "{rounded.search-input}"
    backgroundColor: "{colors.field}"
  running-preview:
    rounded: "{rounded.running-preview}"
  desktop-shelf:
    height: "{spacing.desktop-shelf}"
    backgroundColor: "{colors.desktop-shelf-acrylic}"
---

# Mobile Shell

## Overview

Frosted Dock describes Pearl, the shared window host in [Interface Studio](../index.html). You can leave a draft open, inspect another study, and return to the same live window. Pearl manages window placement and presentation. Each study manages its own documents, drafts, and editing controls. Desktop and compact mode share the window stack.

The same artwork identifies each app on both hosts. On Home, the local time and date sit above the grid. The glass Dock holds favorites while the grid scrolls over Tide. Search and Running sit just above the Dock, within thumb reach. On the desktop, leave a gap around the shelf so the Dusk wallpaper separates it from the working windows.

- **Compact workflow.** The [iPhone Home Screen](https://support.apple.com/guide/iphone/move-apps-and-widgets-on-the-home-screen-iphd2fc8ce30/26/ios/26) distinguishes arranging apps from launching them. The [iPhone App Library](https://support.apple.com/guide/iphone/find-and-use-your-apps-in-app-library-iph87abad19a/26/ios/26) separates browsing and searching from placing favorites. The [iPhone App Switcher](https://support.apple.com/guide/iphone/switch-between-open-apps-iph1a1f981ad/ios) previews an existing app before it resumes. In Pearl, open **Search** to browse the catalog and **Edit Home** to rearrange the scrolling Home grid. In Running, swipe or use the labeled controls to browse live windows.
- **Desktop workflow.** The [ChromeOS shelf](https://support.google.com/chromebook/answer/3113576) is the reference for launching and pinning studies near the working windows. [ChromeOS desks](https://support.google.com/chromebook/answer/9594869) show how to keep a window identifiable in a larger work area. Pearl separates window controls from study controls. It does not reproduce multiple desks or ChromeOS materials.

Open the same host at a wide or compact width, or follow a deep link such as [App IDE](../index.html#app=project-workspace), which opens the Project Workspace study. Pearl runs locally in a browser. This does not test the design on iPhone or Chromebook hardware.

The [desktop chrome](../studio/desktop-chrome.css) and [Home layout](../studio/home-layout.css) define the rendered colors and geometry. The [window controller](../studio/desktop-shell.js) and [study bridge](../studio/app-bridge.js) keep focus recovery separate from placement.

## Colors

Set white captions on the shaded wallpaper and dark ink on the light Search sheet. A blue dot with a white rim identifies a live window. A solid outline marks a picked tile and a dashed outline its destination. Keep keyboard focus visible against both the artwork and the wallpaper.

## Typography

Use system UI type. Home captions wrap at 0.75rem. Give search results a 17px name and a smaller task description; input text has a 16px minimum. Desktop window and shelf chrome use 13px text.

## Layout

- **Home.** Show named study tiles in a scrolling grid. At 390px the grid uses four columns. At a workspace container width of 510px or more it can use six. Keep **Edit Home** in the header. At rest, keep Search and Running separate beneath the placement area.
- **Search.** Open Search to browse the catalog. An empty query shows the available studies for the selected category. A query or category filter narrows the result list without changing Home placements. Each row shows an icon, study name, and category. Activate a result to open the study or resume its existing window.
- **Running.** The selected card previews a live window and shows its name, step count, and a separate close control. Activate the card to resume that window. Previous and Next change only the preview, without resuming the window or editing its document.
- **Dock.** Keep up to four positions at the bottom. Show the names while editing and keep them accessible at rest. Hide the empty Dock outside editing. Let the 60px marks shrink before reducing touch targets below 44px.
- **Desktop.** Reserve 68px below the windows for the shelf and its 10px bottom gap. Keep the 44px Launcher target separate from pinned and running apps. Activate a result to open or resume a study. Use the title rail, not the study toolbar, to move, park, or close the window. The desktop shelf and compact Dock have separate placements.

## Appearance

Start in Light. Use the moon beside the shelf clock or Edit Home to switch to Dark. The sun switches back. On a single desktop preview use the title rail. Remember the setting when storage is available. Keep open and parked windows mounted, including unfinished edits, the search query and Home placement.

Dark keeps the same thin edge and lowers the luminance of Dusk and Tide behind the glass. Keep launcher artwork, print stock, photos, video, meter colors and measured samples independent of the control surfaces. Light can mean brushed mid-tone metal on a mixing desk rather than a white plate. Outside the host, follow the device appearance unless the URL requests `?appearance=light` or `?appearance=dark`.

## Elevation & Depth

Let the wallpaper curves show through the Dock with 15px blur. Keep the reflection on a single pixel of the rim. A broad inner highlight at the bottom would make this thin sheet look like a thick lens. Keep Search more opaque behind text. Dim the wallpaper behind Running, never the live preview itself.

On desktop, use 18px blur for the launcher and shelf and 16px for the title rail. The active window casts a deeper shadow and catches a brighter rim than the windows behind it. Keep the work opaque so moving a window cannot change a color proof. Use solid surfaces when transparency is reduced. The [Plasma floating panel](https://kde.org/announcements/megarelease/6) informs separation from the screen edge, and [Acrylic](https://learn.microsoft.com/en-us/windows/apps/design/style/acrylic) informs diffusion behind controls.

## Shapes

Use 36px Dock corners, 32px Search sheet corners and 22px Running preview corners. Keep the artwork’s own silhouette. Inset Search separators to the text column rather than drawing a box around every row.

## Motion & Micro-interaction

A return to Home can move the active study mark toward its Home position over 145ms, limited to 13px per axis. The desktop launcher uses a 110ms ease-out translation when motion is allowed. In placement editing, the tile under the pointer moves with it. The source dims and the proposed slot gets a dashed outline. Do not wiggle stationary icons. Reduced motion removes the mark transfer and the enlarged drag ghost while preserving placement, focus, and selection cues.

## Components

- **Placement editing.** Open **Edit Home** before changing placement. Drag a tile or pick it and choose an available spot. **Done** saves the arrangement. **Cancel** restores the previous arrangement. Opening a study does not place it. The layout draft is separate from any open document draft.
- **Running preview.** Browse live windows without changing their documents or controls. When a study supports focus restoration, resume the named window at the saved focus target and selection. Keep **Close** separate from the action that resumes a window.
- **Focus handoff.** On explicit resume, keep the window visible. Show **Returning to your work** while the host waits for the study to confirm that it restored focus. Keep shell controls available. A deliberate Tab or pointer action can interrupt the restore. If the study does not confirm, show how to enter the window with Tab or a click without moving focus or replaying keystrokes.
- **Search.** Give the field a persistent label and a 44px minimum target. Show results and the match count in the sheet. Search uses the same study registry as Home. Opening a result neither adds a Home placement nor creates another window for an already running study.

## Do's and Don'ts

- Make **Home** answer where a study is placed. Make **Search** answer what is available. Make **Running** answer what can resume. Make **Dock** placement an explicit choice.
- Keep tinted decoration behind the work. Reserve readable surfaces and focus outlines for actions.
- Check the same draft through compact Home, Search, and Running and the desktop shelf. A capture cannot confirm that the draft or its focus resumes.
