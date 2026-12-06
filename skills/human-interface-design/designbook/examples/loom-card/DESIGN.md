---
version: alpha
name: Loom Card
description: Inspect a woven repeat and see what one tie changes.
colors:
  primary: "#A64210"
  stock: "#FFFFFF"
  desk: "#F8F6F3"
  ink: "#333333"
  muted: "#666666"
  ruler: "#333333"
  machine-stock: "#FAF9F6"
  inactive-cell: "#F1EFEB"
  hover: "#EDE8DE"
  tie-hover: "#EDE8DE"
  scene: "#EEE7DB"
  diagram-ground: "#F7F1E4"
  diagram-mark: "#333026"
  indigo: "#304367"
  madder: "#8C442F"
  walnut: "#624B3E"
  oat: "#DBC5A0"
typography:
  body:
    fontFamily: "system-ui, sans-serif"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.4
  tool:
    fontFamily: "system-ui, sans-serif"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.4
  ruler:
    fontFamily: "system-ui, sans-serif"
    fontSize: 10px
    fontWeight: 400
    lineHeight: 1
  zone:
    fontFamily: "system-ui, sans-serif"
    fontSize: 11px
    fontWeight: 650
    lineHeight: 1.1
  crossing:
    fontFamily: "system-ui, sans-serif"
    fontSize: 11px
    fontWeight: 550
    lineHeight: 1.4
  standalone-title:
    fontFamily: "system-ui, sans-serif"
    fontSize: 26px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: -0.025em
spacing:
  tool-hit: 44px
  compact-tool-hit: 34px
  tie-cell: 24px
  narrow-tie-cell: 20px
  low-tie-cell: 18px
  draft-cell: 22px
  enlarged-repeat-cell: 58px
  pick-strip-cell: 24px
  pane-header: 37px
  grid-rule: 1px
  compact-scene-min: 124px
  draft-port-min: 200px
  draft-port-max: 625px
rounded:
  tool: 2px
  cell: 0px
components:
  sheet:
    backgroundColor: "{colors.stock}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
  standalone-page:
    backgroundColor: "{colors.desk}"
  standalone-title:
    typography: "{typography.standalone-title}"
  tool:
    backgroundColor: "{colors.stock}"
    textColor: "{colors.ink}"
    typography: "{typography.tool}"
    rounded: "{rounded.tool}"
  tool-hover:
    backgroundColor: "{colors.hover}"
  selected-tool:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.stock}"
    typography: "{typography.tool}"
    rounded: "{rounded.tool}"
  draft-label:
    textColor: "{colors.ink}"
    typography: "{typography.zone}"
  draft-ruler:
    textColor: "{colors.ruler}"
    typography: "{typography.ruler}"
  tie-cell:
    backgroundColor: "{colors.machine-stock}"
    rounded: "{rounded.cell}"
  inactive-draft-cell:
    backgroundColor: "{colors.inactive-cell}"
  tie-cell-hover:
    backgroundColor: "{colors.tie-hover}"
  tie-action-mark:
    backgroundColor: "{colors.primary}"
  specimen-stage:
    backgroundColor: "{colors.scene}"
  indigo-warp-strip:
    backgroundColor: "{colors.indigo}"
  madder-warp-strip:
    backgroundColor: "{colors.madder}"
  walnut-warp-strip:
    backgroundColor: "{colors.walnut}"
  oat-weft-strip:
    backgroundColor: "{colors.oat}"
  structure-face:
    backgroundColor: "{colors.diagram-ground}"
  structure-mark:
    backgroundColor: "{colors.diagram-mark}"
  crossing-readout:
    textColor: "{colors.ink}"
    typography: "{typography.crossing}"
  float-readout:
    textColor: "{colors.muted}"
---

# Loom Card

## Overview

Open [Loom Card in Interface Studio](../index.html#app=loom-card). A weaver can select a crossing, find its shaft and treadle, and test what one tie changes without losing the surrounding cloth. The sample has 32 ends and 16 picks. Threading and treadling are references. Selecting a crossing does not edit the draft.

## Colors

Use white stock, warm machine cells, and thin rules. Use charcoal for draft marks and a light line with a dark outer edge for the selected crossing. Use blue for keyboard focus. Use orange for the tie candidate, its affected crossings, and the corner of the last edited tie. In dark appearance, use warm dark stock, light marks, and a lighter orange. In forced colors, keep the chart's square and dash distinct and retain a visible focus ring.

Use dye colors only to identify yarn. In forced colors, use the same contrast palette for the rendered yarn and its legend swatches. Keep the dye name on the dye control. Use light and shadow to show which yarn passes in front. The cloth is opaque. Shell acrylic marks window layering, not yarn depth.

## Typography

Use system sans. Set controls at 12 px and the drafting labels and crossing readout at 11 px. Set ruler numbers at 10 px with tabular figures. Give the selected coordinates more weight than the rest of the readout. The 26 px title appears only in the standalone page.

## Layout

Place the front draft and cloth side by side above a shared crossing readout, related tie, and **Undo**. Put Tie-up at the upper left of the draft, Threading above Drawdown, and Treadling to its left. Align the shaft rows and treadle columns with Tie-up. Keep both rulers and the corresponding machine data visible while the draft scrolls.

At 720 px of inner width and below, put the cloth first and show one front drawdown row for the selected pick. Keep the related tie and **Undo** below the row. At the 320 × 360 px window floor, all three remain visible together. Use **Full draft** for the four-part diagram and **Back to cloth** to return to the same view. Reveal the crossing on first entry or when its coordinates change. Reopening the same selection keeps the draft pan. In short windows, allow the work area to scroll to the remaining controls and float measurements.

Use square 22 px cells for the full front drawdown. Each row and column represents a nominal 2 mm pitch. **One repeat** crops to the structure repeat at the selected crossing, or at the last selected crossing after clearing it. In a wide window, center the cropped draft and enlarge its square cells up to 58 px to fit the available width and height. Keep the 22 px cells in the narrow full draft. Use absolute End and Pick coordinates in both views. **Repeat guides** adds division lines and marks the active repeat in the full sample.

## Elevation & Depth

Keep the draft flat and show its front regardless of the camera. **Color** marks each drawdown cell by its upper yarn. **Structure** uses a square for warp over and a dash for weft over. The cloth viewer uses curved, shaded yarn with caps at the rim. Its front, edge, and back views show the order of the same yarns. They do not predict yarn diameter, drape, or finished fabric.

## Shapes

Use square draft cells and small tool corners. A double edge marks the exact crossing. Use outlines for its Threading, Treadling, and Tie-up cells. Direction ticks mark other crossings that share the selected tie. In the cloth, brackets mark the selected crossing. Yarn selection also marks the visible parts of that thread. The visible yarn and the selectable yarn must have the same depth order.

## Motion & Micro-interaction

Keep the cloth and its cursor under the pointer during an orbit or pan. On a tie press, show the candidate in the cloth and mark its affected draft crossings. Reserve a line for **Preview** so the release target stays in place. Keep the front drawdown, pressed values, readout, and float measurements committed until release. Release on the original button to commit. Release outside, press Escape, or leave the foreground to cancel. Space previews on press and commits on release. Enter commits immediately.

After commit or **Undo**, fade the draft direction marks over 160 ms. In reduced motion, skip the fade. Retain static selection, candidate, and committed cues.

## Voice & Content Strategy

Name the End, Pick, shaft, treadle, and upper yarn in the front readout. Label the cloth camera separately. Measure the longest floats across the full sample even in **One repeat**. Count warp floats in picks and weft floats in ends. Report the previous length only if the latest committed tie changed it.

## Components

- **Tie-up.** Each active square is a button. Arrow keys move between buttons. In plain weave, the unused shafts and treadles remain visible but inactive. A solid candidate square proposes a tie. A dashed square proposes removing one. The related tie below the cloth edits the same connection.
- **Cloth viewer.** Tap or click a crossing. In **Yarn** mode, select the exposed thread at that point. Drag to orbit, or choose **Pan** to move the cloth without changing its angle. Use arrows to move one End or Pick. Use Shift with arrows to orbit, Alt with arrows to pan, and 1, 2, or 3 for Front, Back, or Oblique. Hold T to preview the related tie, then release to commit.
- **Undo.** Undo the last tie for the current pattern. Keep the dye, yarn order, camera, selection, view mode, crop, and pan.

## Do's and Don'ts

Keep the changed crossing and its unchanged neighbor readable together. Do not tint the cloth as a whole, move the grid when a tie changes, or use dye as a selection color.
