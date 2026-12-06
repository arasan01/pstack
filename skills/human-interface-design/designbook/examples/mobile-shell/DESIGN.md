---
version: alpha
name: Frosted Dock
description: Pearl window chrome with distinct places to launch, find, resume, and place studies.
colors:
  primary: "#174cc3"
  ink: "#182031"
  muted: "#414d63"
  mobile-ground: "#eceaf0"
  mobile-surface: "#edf1fa"
  field: "#f8faff"
  field-edge: "#697895"
  mark-running: "#285788"
  placement-selected: "#41619c"
  placement-proposed: "#2e58a2"
  mobile-hover: "#dce4f7"
  desktop-hover: "#e3eafb"
  desktop-selected: "#d5e0f7"
  desktop-edge: "#7785a0"
  desktop-shelf-solid: "#eef1f8"
  desktop-shelf-acrylic: "rgb(238 242 252 / 0.68)"
  desktop-active-rail-acrylic: "rgb(243 246 252 / 0.89)"
typography:
  desktop-chrome:
    fontFamily: "system-ui, sans-serif"
    fontSize: 13px
    lineHeight: 1.4
  home-label:
    fontFamily: "system-ui, sans-serif"
    fontSize: 0.72rem
    fontWeight: 630
    lineHeight: 1.17
  search-input:
    fontFamily: "system-ui, sans-serif"
    fontSize: 1rem
rounded:
  dock: 25px
  search-sheet: 22px
  running-preview: 18px
  home-target: 12px
  search-input: 12px
  desktop-window: 10px
spacing:
  home-header: 62px
  home-grid-gap: 4px
  dock-gap: 2px
  dock-padding: 6px
  app-mark-box: 47px
  home-tile-min-height: 71px
  dock-tile-min-height: 64px
  touch-control: 44px
  search-result-min-height: 56px
  desktop-shelf: 56px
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

Pearl uses a pale periwinkle ground, a fine rim light, and acrylic at the edges of the work. Blue marks focus and placement. Rounded controls distinguish the Dock and sheets from the flat study catalog.

- **Compact workflow.** The [iPhone Home Screen](https://support.apple.com/guide/iphone/move-apps-and-widgets-on-the-home-screen-iphd2fc8ce30/26/ios/26) distinguishes arranging apps from launching them. The [iPhone App Library](https://support.apple.com/guide/iphone/find-and-use-your-apps-in-app-library-iph87abad19a/26/ios/26) separates browsing and searching from placing favorites. The [iPhone App Switcher](https://support.apple.com/guide/iphone/switch-between-open-apps-iph1a1f981ad/ios) previews an existing app before it resumes. In Pearl, open **Search** to browse the catalog and **Edit Home** to rearrange the scrolling Home grid. In Running, swipe or use the labeled controls to browse live windows.
- **Desktop workflow.** The [ChromeOS shelf](https://support.google.com/chromebook/answer/3113576) is the reference for launching and pinning studies near the working windows. [ChromeOS desks](https://support.google.com/chromebook/answer/9594869) show how to keep a window identifiable in a larger work area. Pearl separates window controls from study controls. It does not reproduce multiple desks or ChromeOS materials.

Open the same host at a wide or compact width, or follow a deep link such as [App IDE](../index.html#app=project-workspace), which opens the Project Workspace study. Pearl runs locally in a browser. This does not test the design on iPhone or Chromebook hardware.

The [desktop chrome](../studio/desktop-chrome.css) and [Home layout](../studio/home-layout.css) define the rendered colors and geometry. The [window controller](../studio/desktop-shell.js) and [study bridge](../studio/app-bridge.js) keep focus recovery separate from placement.

## Colors

Use dark ink on the pale wallpaper and work chrome. Keep labels readable independently of icon art. The blue outline identifies keyboard focus. A small blue dot at the icon corner means the study already has a window. A solid outline marks the picked tile in layout editing. A dashed outline marks a potential destination. None of these states colors the entire Home grid.

Opaque ink on the search field measures 15.59:1, muted text on the solid mobile band 7.53:1, and focus blue against that band 6.49:1. Measure wallpaper and translucent layers against their actual backdrops instead of applying these ratios.

## Typography

Use system UI type. Compact Home labels are 0.72rem, or 11.52px at the default root size. Let names wrap below the mark rather than relying on the icon alone. Search input text has a 16px minimum. Desktop window and shelf chrome use 13px text. Give the study name more space than any window status.

## Layout

- **Home.** Show named study tiles in a scrolling grid. At 390px the grid uses four columns. At a workspace container width of 510px or more it can use six. Keep **Edit Home** in the header. At rest, keep Search and Running separate beneath the placement area.
- **Search.** Open Search to browse the catalog. An empty query shows the available studies for the selected category. A query or category filter narrows the result list without changing Home placements. Each row shows an icon, study name, and category. Activate a result to open the study or resume its existing window.
- **Running.** The selected card previews a live window and shows its name, step count, and a separate close control. Activate the card to resume that window. Previous and Next change only the preview, without resuming the window or editing its document.
- **Dock.** Keep up to four placements under the grid and above navigation. Hide an empty Dock outside layout editing. Show the empty drop position while editing if a study can be added. Keep 47px icon boxes inside larger hit targets. Home and Dock tiles have 71px and 64px minimum heights, respectively.
- **Desktop.** Use a 56px shelf and a 44px Launcher control below the movable windows. Keep pinned launch points and running windows identifiable on the shelf. Activate a Launcher result to open the study or resume its existing window. Use the title rail, not the study toolbar, to move, park, or close the window. The desktop shelf and compact Dock have separate placements.

## Elevation & Depth

Use the Pearl wallpaper behind the controls. Keep the label readable before adding glass detail. Give the mobile Dock a cool translucent gradient, a 1px rim, and `blur(16px) saturate(112%)`. Search and the Running navigation controls use a brighter sheet with 16px blur and 125% saturation where supported. A Running preview retains the study beneath the host controls.

On desktop, limit acrylic to the shelf, launcher, and active title rail. The shelf uses `rgba(238, 242, 252, 0.68)` and the active rail uses `rgba(243, 246, 252, 0.89)`, both with 12px blur. The launcher uses 18px blur. Use an inset top rim and a shallow contact shadow to separate adjacent layers. Keep the study body opaque and preserve the solid fallbacks when transparency is reduced.

## Shapes

Use a 25px Dock corner, 22px Search sheet corner, and 18px Running preview corner to separate these objects from standard controls. A Home tile has a 12px target corner around a 47px icon box with a 23% corner. The desktop window has 10px corners. Keep rounded geometry at the object boundary, not on each Search row.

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
