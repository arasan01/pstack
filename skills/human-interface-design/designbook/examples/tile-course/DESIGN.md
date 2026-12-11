---
version: alpha
name: Cut Register
description: Visual specification for the Tile Course workspace.
colors:
  primary: '#262626'
  canvas: '#f6f6f5'
  stage: '#e5e4e0'
  plan: '#ffffff'
  edge: '#cacac8'
  current-tool: '#c6531c'
  region-outline: '#b9531c'
  focus: '#14679a'
  whole-piece: '#8ebd80'
  cut-piece: '#e7cc76'
  critical-piece: '#e17872'
  hatch-light: '#f2b5ad'
  hatch-ink: '#932b27'
  critical-label: '#811f1a'
  saved-origin: '#5b345b'
  candidate-origin: '#a04487'
typography:
  workbench:
    fontFamily: 'Segoe UI, system-ui, sans-serif'
    fontSize: 13px
    lineHeight: 1.4
  measure:
    fontSize: 13px
  measure-compact:
    fontSize: 17px
rounded:
  button: 0px
spacing:
  coordinates-gap: 8px
  inspector-block: 9px
  inspector-inline: 13px
components:
  critical-plan-label:
    textColor: '{colors.critical-label}'
    backgroundColor: '{colors.plan}'
    typography: '{typography.measure}'
---

## Overview

In [Tile Course](experience/index.html), a tile planner moves the starting point and identifies which pieces become too short. [ViSoft Premium Tile Region](https://faq.visoft.de/docs/tile-region-optimize-tiling/) is the workflow reference for moving the starting point in 3D and finding whole, cut, and critical pieces on the floor. The measured labels and cut threshold describe this study, not native ViSoft behavior.

## Tile placement

Open the vestibule in 3D with Floor 1 selected. Move the origin by clicking the floor or entering coordinates. Compare the return cuts in plan, then cancel or undo without losing the camera.

Group project setup under Project and put the starting point and measured cuts before region setup. Pair the counts with a proportional strip so a small critical group remains visible. Float only the view switcher and camera readouts above the drawing. Keep wall shadows anchored to the room as it turns. At 390 × 700 the drawing precedes the controls.

## Colors

In Dark, use warm graphite for the tool panels and copper for the active tab. The room lighting, material swatch, plan paper and whole, cut and critical tile colors remain fixed across appearances.

Use pale panels and square controls around the floor. Muted orange marks the active tool. Use green for whole pieces, yellow for cut pieces, and red for critical pieces. In plan, also mark critical pieces with hatching, leaders, and numeric labels. Keep the warm region outline distinct from short-piece marks and the 2 px blue keyboard focus outline.

## Typography

Use tabular numerals in cut tables. Show the width of each short piece in centimetres. Set plan measurement labels to 13 px at wide sizes and 17 px at widths up to 740 px. The SVG projection can change how large the labels appear. Keep both leaders legible where two cuts meet at a corner.

## Layout

Keep Floor, Wall, and 3D above the working view. At desktop widths, put the inspector in the adjacent 296 to 324 px dock. At widths of 740 px or less, place the view above the inspector and its fields.

## Elevation & Depth

Show the room with wall edges, the door swing, grout, and cut polygons. Keep the plan grid faint. Distinguish physical edges and openings from region and cut annotations. Do not put a raised card between a piece and its measurement.

## Shapes

Keep toolbar controls square. Draw the warm region outline with a `6 3` dash pattern. Draw the saved starting point with a pale center and the proposed starting point with a colored center. Do not use the starting point marker to label a short cut.

## Motion & Micro-interaction

As the starting point moves, redraw the pieces without changing the doorway or room boundary. Keep camera changes separate from edits to the tile pattern. Undo restores the previous pattern without moving the camera.

## Components

**Critical piece.** In Tile, select Floor 1 and move its starting point. Update the cut counts as the floor preview changes. Show each short piece's width beside the piece. Distinguish the proposed starting point from the saved one.

**Installation drawing.** On a shared sheet, keep the region title, seam notes, door marks, and cut widths distinct. Keep two-digit quantities on one line in the part table. At 390 px, keep the room table within its 370 px work area so installers can read dimensions without horizontal scrolling.

## Do's and Don'ts

- Put a cut warning on the piece and keep its width next to the affected edge.
- Preserve the door and room outline while the tile pattern changes.
- Do not rely on red alone or make the operator infer which piece a total describes.
