---
version: alpha
name: Map layers
description: Compare aerial imagery with mapped crossings and trails in Yosemite Valley.
colors:
  primary: "#1C1A18"
  toolbar: "#FAF9F4"
  chrome-rule: "#D1CABC"
  control-edge: "#8A8170"
  secondary-text: "#544E44"
  active-ink: "#404823"
  active-fill: "#E7E8D1"
  active-contact: "#D9DCC3"
  focus: "#345BCC"
  map-land: "#F4F1E5"
  outside-coverage: "#DDD9CB"
  river-fill: "#9DBFC6"
  river-line: "#527D8A"
  trail: "#A04438"
  deck: "#F4D36E"
  deck-outline: "#202F2A"
  seam: "#FCFCF5"
  seam-edge: "#233027"
  grip-ink: "#28251E"
  grip-edge: "#716958"
  grip-opaque: "#F5F3EC"
  grip-opaque-held: "#E9E5DA"
  grip-acrylic: "#F5F3ECB3"
  grip-acrylic-held: "#E9E5DAD9"
  extent-fill: "#40482314"
typography:
  title:
    fontFamily: "system-ui, sans-serif"
    fontSize: 20px
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  title-narrow:
    fontFamily: "system-ui, sans-serif"
    fontSize: 18px
    fontWeight: 500
    lineHeight: 1.2
  layer-label:
    fontFamily: "system-ui, sans-serif"
    fontSize: 13px
    fontWeight: 550
    lineHeight: 1.4
  comparison-toggle:
    fontFamily: "system-ui, sans-serif"
    fontSize: 12px
    fontWeight: 650
    lineHeight: 1.4
  bridge-label:
    fontFamily: "system-ui, sans-serif"
    fontSize: 12px
    fontWeight: 650
  map-furniture:
    fontFamily: "system-ui, sans-serif"
    fontSize: 11px
    fontWeight: 650
    lineHeight: 1.4
  source-note:
    fontFamily: "system-ui, sans-serif"
    fontSize: 10px
    fontWeight: 400
    lineHeight: 1.4
rounded:
  comparison-grip: 12px
  edge-control: 7px
  disclosure: 7px
spacing:
  edge-inset: 6px
  locator-width: 286px
  locator-height: 62px
  locator-height-compact: 42px
  layer-panel-width: 170px
  compact-target: 44px
  comparison-width: 54px
  comparison-height: 38px
  comparison-hit-width: 66px
  comparison-hit-height: 58px
  comparison-focus-gap: 2px
components:
  aerial-divider:
    backgroundColor: "{colors.seam}"
    width: 2px
  aerial-divider-edge:
    backgroundColor: "{colors.seam-edge}"
    width: 1px
  comparison-grip:
    backgroundColor: "{colors.grip-acrylic}"
    textColor: "{colors.grip-ink}"
    rounded: "{rounded.comparison-grip}"
    width: "{spacing.comparison-width}"
    height: "{spacing.comparison-height}"
  comparison-grip-held:
    backgroundColor: "{colors.grip-acrylic-held}"
  comparison-grip-fallback:
    backgroundColor: "{colors.grip-opaque}"
  comparison-grip-fallback-held:
    backgroundColor: "{colors.grip-opaque-held}"
  edge-tools:
    backgroundColor: "{colors.toolbar}"
    rounded: "{rounded.edge-control}"
    height: "{spacing.compact-target}"
  layer-disclosure:
    backgroundColor: "{colors.toolbar}"
    rounded: "{rounded.disclosure}"
    width: "{spacing.layer-panel-width}"
  region-title:
    textColor: "{colors.primary}"
    typography: "{typography.title}"
  layer-label:
    textColor: "{colors.primary}"
    typography: "{typography.layer-label}"
    height: "{spacing.compact-target}"
  source-badge:
    textColor: "{colors.primary}"
    backgroundColor: "{colors.toolbar}"
    typography: "{typography.map-furniture}"
    padding: 3px 6px
  comparison-toggle:
    backgroundColor: "{colors.toolbar}"
    textColor: "{colors.primary}"
    typography: "{typography.comparison-toggle}"
    padding: 0px 9px
    height: "{spacing.compact-target}"
  comparison-toggle-on:
    backgroundColor: "{colors.active-fill}"
    textColor: "{colors.active-ink}"
  comparison-toggle-contact:
    backgroundColor: "{colors.active-contact}"
    textColor: "{colors.active-ink}"
  map-plot:
    backgroundColor: "{colors.outside-coverage}"
  aerial-grip-target:
    width: "{spacing.comparison-hit-width}"
    height: "{spacing.comparison-hit-height}"
  valley-locator:
    backgroundColor: "{colors.toolbar}"
    rounded: "{rounded.disclosure}"
    width: "{spacing.locator-width}"
    height: "{spacing.locator-height}"
  valley-locator-compact:
    height: "{spacing.locator-height-compact}"
  camera-extent:
    backgroundColor: "{colors.extent-fill}"
  crossing-stop-selected:
    backgroundColor: "{colors.active-fill}"
    textColor: "{colors.primary}"
  map-land:
    backgroundColor: "{colors.map-land}"
  bridge-name:
    typography: "{typography.bridge-label}"
    height: "{spacing.compact-target}"
  source-note:
    textColor: "{colors.secondary-text}"
    typography: "{typography.source-note}"
---

# Map layers

## Overview

[Map layers in Interface Studio](../index.html#app=map-layers) lets trail data reviewers compare a mapped approach with the bridge deck in an aerial image. Both sources share one map and one extent. Open **Bridges** to locate one of three crossings along the Merced River.

## Colors

Use opaque off-white for the tools and disclosures. Fill the area outside the source sheet with warm gray. Do not tint the aerial or repeat its pixels in the margins.

Use a blue river, dashed rust trails, and solid gold decks with a dark outline. Keep the gold deck stroke at 3 screen pixels. Reserve olive for the inspection brackets, the viewport footprint, and selected controls. Use checks, rings, or rules as well as color to show selection. Use blue for keyboard focus.

## Typography

Use the Shell title when embedded. The standalone title is 20 px on desktop and 18 px at narrow widths. Use 12 px for edge controls and bridge names, 13 px for map place names, 11 px for source captions and scale, and 10 px for the credits. Wrap bridge names rather than shrinking them. Hide a mapped place name when the seam would cut through it.

## Layout

Fill the window with one comparison plot and a small credits row. Fit the entire source sheet at 100%, and show local geography at inspection zoom. Clip both sources and the seam to their shared coverage. Keep the frame fixed when comparison or layer visibility changes.

Place Compare and navigation in one edge group, and Bridges and Layers in another. Keep 44 px targets without reserving a full-width toolbar. Keep the same focused control when the window resizes. Keep the map large at 320 × 360 px and avoid horizontal scrolling.

Show the geographic locator only in the Bridges disclosure. Draw the river, the actual camera footprint, and three geographic markers with leaders to their bookmark buttons. Open Layers separately. Place each disclosure near its trigger when space allows. Keep the trigger, the other edge commands, the selected deck and its surroundings, and the grip clear. Try another edge or shorten the locator before narrowing the disclosure or scrolling within it. Pressing the same trigger again closes the disclosure without changing the map.

On opening a disclosure, focus its first control or its selected bookmark. On a choice or Escape, close it and return focus to the trigger. When a map gesture closes the disclosure, focus the map or divider instead.

## Elevation & Depth

Keep a fine sheet edge and short lower-right shadow in the margin outside the source coverage. Use opaque edge controls and disclosures. Draw a pale seam with a dark edge so the boundary reads over forest shadow, light granite, and mapped land.

Use a raised rim only on the comparison grip. Light its upper-left bevel and cast its contact shadow below and to the right. Use 9 px backdrop blur at 80% saturation inside the rim. Only the grip shows the actual source tones beneath it. Keep the arrows, source badges, scale, and navigation controls sharp.

Use an opaque grip when blur is unavailable, transparency is reduced, or contrast is increased. In forced colors, use system colors for the seam, grip, selection, and focus.

## Shapes

Use a 54 × 38 px grip with 12 px corners and two arrows. Extend its hit area to 66 × 58 px. Keep the grip and hit area inside the visible part of the source sheet at either limit. The seam stays at the exact divider position.

Enclose the selected deck with four open corners and a pale outline. Keep the deck interior clear. Choose a vertical grip position away from the projected inspection area and keep the grip at that height during a wipe.

## Motion & Micro-interaction

Move the divider and map directly with the pointer. Keep the grab offset and apply no easing to position. A held grip uses a denser face and shorter shadow. Change only the grip's finish over 100 ms, or immediately in reduced motion. Escape or pointer cancellation restores only the active gesture's starting position.

Use a 180 ms transition for bookmark, zoom, and reset commands. Sample the camera once per frame for both sources, the inspection brackets, the scale, and the valley overview. Start an interrupted camera command at the displayed camera, not the previous destination. For reduced motion, apply the destination immediately. Keep selection and focus legible without motion.

When a pan or wipe begins during a camera transition, stop the transition at the displayed camera before measuring the grab. Do not resume the old transition after release or cancellation. Canceling a wipe restores only its starting fraction.

When the Shell deactivates or hides the window, cancel the uncommitted pan or wipe and release its pointer capture. Finish an accepted camera command at its destination without replaying the transition on return. Preserve the selection, layer settings, and saved divider position. Defer label measurement at zero size. Recheck the labels on return, even if the map dimensions have not changed. A Shell notification does not move focus into the map.

## Voice & Content Strategy

Name both sources and say which side they occupy. When a side is too narrow for a badge, use a fixed key with the two directions. Give the comparison slider an accessible value that states the share of each source. Use the full bridge names on the overview buttons. Keep source credits and the reference-only warning below the map.

Open credit links outside the embedded app document. Keep the workspace on its launch URL.

## Components

- **Comparison control.** Keep the native range arrows, Home, and End available. The saved 4% to 96% position is a fraction of the visible source sheet, not the outer map frame. Without comparison, show the mapped source across the plot. Restore the saved divider position when comparison resumes. Do not move the camera or reset the selected crossing.
- **Comparison toggle.** An inset bottom rule marks the enabled state independently of the fill. The focus outline stays separate from that rule.
- **Map layers.** The disclosure shows checkboxes with solid deck and dashed trail swatches. Unchecking both layers leaves the base river and roads. Neither checkbox moves the inspection point.
- **Registration brackets.** Attach the brackets to the crossing coordinate, not the seam or the center of the screen. Draw them over both sources, even when mapped crossings are hidden. If the crossing moves offscreen during a pan, keep the selection in the overview.
- **Bridges.** The disclosure uses the main map's actual view bounds for the locator, clipped to the sheet. Each geographic marker and its name activate the same bookmark. A ring and a rule denote selection. The closed trigger names the selected crossing.
- **Map navigation.** Drag the map or pan with its arrow keys when the map can move. Zoom changes scale without clearing the crossing. **Home** clears the selection and fits the sheet without resetting comparison, the divider value, or layer visibility.

## Do's and Don'ts

- Blur only the grip. Keep the registration brackets, map marks, and locator sharp.
- Use solid bridge decks and dashed trails so the line types remain distinct without color.
- Keep the bridge label in the locator. Do not attach it to the grip or place a replacement marker at the screen edge.
