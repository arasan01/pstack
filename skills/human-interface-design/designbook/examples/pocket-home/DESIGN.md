---
version: alpha
name: Pocket Home
description: Rearrange familiar app tiles between a home grid and a four-position Dock, then try the layout.
colors:
  canvas: "#F5F5F7"
  paper: "#FFFFFF"
  ink: "#1D1D1F"
  secondary-ink: "#515154"
  separator: "#DCDDE1"
  primary: "#0071E3"
  text-action: "#0066CC"
  calendar-date: "#A73529"
  coastal-ground: "#243F4B"
  dock-tint: "#152F4166"
  dock-opaque: "#3B535F"
  dock-edge: "#788D96"
  position-outline: "#FFFFFF44"
  empty-outline: "#FFFFFF99"
  drop-tint: "#14293896"
typography:
  app-label:
    fontFamily: "system-ui, sans-serif"
    fontSize: 0.75rem
    fontWeight: 560
    lineHeight: 1.25
  command:
    fontFamily: "system-ui, sans-serif"
    fontSize: 0.875rem
    fontWeight: 620
    lineHeight: 1.3
  date:
    fontFamily: "system-ui, sans-serif"
    fontSize: 1.75rem
    fontWeight: 640
    lineHeight: 1
    letterSpacing: "-0.055em"
  status:
    fontFamily: "system-ui, sans-serif"
    fontSize: 0.8125rem
    fontWeight: 400
    lineHeight: 1.35
  app-title:
    fontFamily: "system-ui, sans-serif"
    fontSize: 2rem
    fontWeight: 620
    lineHeight: 1.1
    letterSpacing: "-0.025em"
spacing:
  home-width: 414px
  upper-minimum: 136px
  widget-gap: 10px
  actions-inset: 10px
  footer-target: 44px
  command-target: 44px
  label-gap: 4px
  minimum-icon: 49px
  maximum-icon: 60px
  minimum-dock: 76px
  maximum-dock: 92px
rounded:
  home-frame: 34px
  dock: 28px
  widget: 22px
  position: 18px
  command: 999px
components:
  agenda:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.date}"
    rounded: "{rounded.widget}"
  map-widget:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.widget}"
  app-actions:
    backgroundColor: '#FFFAF0'
    textColor: '{colors.ink}'
    padding: '{spacing.actions-inset}'
  swap:
    backgroundColor: '#244E52'
    textColor: '{colors.paper}'
    typography: '{typography.command}'
    height: '{spacing.command-target}'
  save:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.paper}"
    typography: "{typography.command}"
    rounded: "{rounded.command}"
    height: "{spacing.command-target}"
  dock:
    backgroundColor: "{colors.dock-tint}"
    textColor: "{colors.paper}"
    typography: "{typography.app-label}"
    rounded: "{rounded.dock}"
  dock-opaque:
    backgroundColor: "{colors.dock-opaque}"
    textColor: "{colors.paper}"
    typography: "{typography.app-label}"
    rounded: "{rounded.dock}"
  drop-position:
    backgroundColor: "{colors.drop-tint}"
  app-sheet:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.app-title}"
---

# Pocket Home

## Overview

The [Pocket Home study](../index.html#app=pocket-home) lets you try a layout before you save it. Move a familiar app between the grid and the four Dock positions. Check where the displaced app goes, then open an app at its new position. The market schedule and pin stay visible during editing.

## Colors

Keep widgets white with dark ink and darken the coastal wallpaper behind white app names. Use color on the tiles to tell apps apart, with distinct silhouettes such as the Notes sheet, Maps pin, and Transit bus. Use blue for **Save** and dark teal for the named swap action.

## Typography

Use system type. Place 12 px labels 4 px below the icons. Use 14 px commands and 13 px editing guidance at the default text size. In the schedule, 11 px tabular times align beside event names. Reserve the 32 px title for an opened app.

## Layout

Place the edit commands above the schedule and map. Keep the widgets visible in the same row in both modes. Align two app rows and the Dock to four shared columns. Outside the compact layout, app rows are 80 to 104 px tall and the Dock is 76 to 92 px tall. The gap above the Dock absorbs changes in height. The standalone page is at most 414 px wide. Commands are at least 44 px high. App targets occupy their full cells.

In a desktop window, fill the work area with the wallpaper and keep the controls in a centered band up to 504 px wide. Remove the standalone frame and gallery link. Pocket Home's Dock sits inside the wallpaper. It is separate from the desktop's running-window list.

At window heights of 520 px or less, use compact shortcuts, 56 px app rows, and a 64 px Dock row. Compact icons range from 38 to 52 px. Keep the four columns and 44 px command targets at 320 × 360. When content needs more room, scroll the work area without scaling the controls.

Below 280 px, place each schedule time above its event name so both remain readable.

## Elevation & Depth

Use acrylic only behind the four Dock positions. A 14 px blur samples the coast behind the Dock. A broad upper-left highlight and a dark lower edge define one tray. Keep the widgets and action dialogs opaque. Without backdrop blur, or when the user requests reduced transparency, use a solid blue-gray tray with the same edge and dimensions. In forced colors, remove the wallpaper and blur, and use system outlines.

## Shapes

Use a 28 px radius for the Dock, 22 px for the full-size widgets, 18 px for the app actions, and 26 percent for the tile faces. Top and left bevels and short contact shadows separate the tiles from the wallpaper. Keep selection on the tile and keyboard focus around the full button. Shallow recesses identify fixed positions in edit mode. Use a thicker dashed line for the drop target, and outline both affected tiles during confirmation.

## Motion & Micro-interaction

On press, shorten the tile's shadow without moving or shrinking the button. On lift, extend the shadow. The dragged app follows the grabbed point without easing. At an occupied drop position, move the other app to the origin as a preview. Keep both app names and buttons intact. When the pointer leaves a target or a command interrupts a move, start the next 185 ms transition at each affected app's current drawn position. With reduced motion, apply position changes immediately. Direct drag still follows the pointer.

**Escape** ends a held drag immediately, before the pointer is released.

## Voice & Content Strategy

Use short app names on the home screen. Name the candidate at its position during a drag. In a full-Dock confirmation, name both apps in the heading and on the swap button. Do not repeat the general edit guidance behind that confirmation.

## Components

- **App button.** Keep the artwork, label, focus, and launch action attached to the same app. The drop position is a separate target. On keyboard navigation, swap, or return to the launcher, scroll only as far as needed to show the final focus position. Do not scroll on drag pickup.
- **App actions.** A tap opens the app. A 480 ms hold, **Shift+F10**, or the context menu key opens the actions beside the app. **Edit Home Screen** begins a draft; the separate **Edit** button does the same.
- **Dock confirmation.** Require confirmation only for an occupied destination in a full Dock. Show both apps at their proposed positions before changing the draft. Initially focus **Keep positions**. That action and **Escape** restore the preview and return focus to the source app. The named swap action changes the draft only.
  In short windows, place the two 44 px commands side by side and fit the confirmation between the proposed tiles when possible. Keep both named destinations in the confirmation when the window is too small to show both tiles.
- **Edit controls.** **Save** applies the draft. If the browser refuses storage, keep the order for this window and show a notice. **Cancel** restores the order in use when editing began. **Undo** reverses the last draft move. The next **Save** retries storage even if the order has not changed.
- **App sheet.** Use the white background for app content. **Back to home** returns focus to the exact app button or widget that opened it.
- **Window lifecycle.** Switching away or hiding the window cancels the current drag without changing the draft, Undo history, open app, or scroll position. Returning to the window does not resume the drag or move focus inside the launcher.
  If the foreground window is resized during a drag, cancel the drag and reveal the focused app at its fixed position. Scroll only if the app still has focus and its position is out of view.
