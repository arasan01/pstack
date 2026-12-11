---
version: alpha
name: Measured Linen
description: Place furniture against a measured plan and inspect the same object in 3D.
colors:
  primary: "#1769B5"
  chrome: "#F1F1F2"
  paper: "#FDFDFC"
  field: "#E1E8EB"
  ink: "#25272D"
  edge: "#C1C2C5"
  selected-row: "#C6DEFA"
  pressed-tool: "#DCEAFC"
  plan-status-background: "#F5F5F6"
  plan-status-text: "#364354"
  focus: "#155BA9"
  viewport-focus: "#3278CA"
  navigation-background: "#EDF0E9CE"
  navigation-text: "#416537"
typography:
  ui:
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.35
  plan-readout:
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    fontSize: 11px
    fontWeight: 400
    lineHeight: 1.3
spacing:
  column-divider: 7px
  row-divider: 6px
  horizontal-ruler: 22px
  vertical-ruler: 25px
  plan-readout-min: 22px
  plan-readout-compact-max: 44px
  camera-button: 23px
  camera-button-compact: 26px
rounded:
  level-tab: 3px
  toolbar-button: 4px
components:
  plan:
    backgroundColor: "{colors.paper}"
  selected-furniture-row:
    backgroundColor: "{colors.selected-row}"
    textColor: "{colors.ink}"
  plan-readout:
    backgroundColor: "{colors.plan-status-background}"
    textColor: "{colors.plan-status-text}"
    typography: "{typography.plan-readout}"
  perspective:
    backgroundColor: "{colors.field}"
  camera-pad:
    backgroundColor: "{colors.navigation-background}"
    textColor: "{colors.navigation-text}"
---

# Measured Linen

## Overview

In [standalone Room Plan](experience/index.html), a home planner can find, move, and inspect the same piece in the furniture schedule, measured plan, and 3D view. [Sweet Home 3D](https://www.sweethome3d.com/userGuide.jsp) is the workflow reference. Light work areas and thin dividers keep the rulers and dimensions legible. Blue ties the selected row to the footprint and the 3D object.

## Furniture placement

Open the living room shelf with silhouettes of the available furniture. Ground pieces with soft contact shadows that follow placement, not the camera. Keep the four resizable panes, ruler scale, selection handles, and exact edits. At 390 px the floating navigation pad must leave the plan and its clearance figures readable.

## Colors

Pearl Dark uses slate for the catalog, furniture list, level tabs and property sheets. Keep the plan on drafting paper and leave the lighting of the perspective view alone. The blue selection in the list follows the selected object in both views.

Use `paper` for the measured area (`.rp-map`) and `field` around the 3D view (`.rp-perspective`). Keep the floor and furniture in their material colors. Use pale blue for the selected table row in Light and deep blue with white text in Dark. Outline its footprint with a darker stroke and white handles, and draw a blue wire box around the selected object in 3D.

Show focus on the control that has it. Give the 3D canvas a 2 px inset outline with `.rp-view-canvas:focus-visible`. Do not use the object's wire box for focus. A pressed toolbar control uses `--studio-selection`. A focused pane uses the thinner `--studio-accent` edge.

## Typography

Keep the interface in the system stack from `studio.css`. Set the furniture table and plan readout at 11 px with tabular numerals. Right-align dimension columns and keep the units with their values. The plan readout text and background have 9.23:1 contrast.

## Layout

In `.studio-workspace`, put the Catalog and furniture schedule on the left. On the right, put the Plan above the 3D view. The vertical divider between columns is 7 px, and the horizontal divider is 6 px. `.rp-map` reserves 25 px for the vertical ruler and 22 px for the horizontal ruler. At 740 px and below, stack Plan and 3D at full width. **Panes** opens the library as an overlay without removing either view. Close the overlay before comparing the views. At 390 × 844, the two panes measured about 351 px and 375 px high. The selected sofa's readout used two lines. Below 520 px, the readout can scroll within 44 px.

## Elevation & Depth

The plan has no perspective. Use the 3D view to check which objects obscure others, how tall each object is, and where furniture sits relative to walls. Draw the selection box in the 3D scene rather than in screen space. Use shadows on floating menus and the compact library to show which pane they overlap. Keep the plan, schedule, and view rectangular and flush with their dividers.

## Shapes

Use 3 px corners on level tabs and 4 px corners on toolbar buttons. Keep the camera pad circular (`.rp-view-tools`, `border-radius: 50%`) with directional controls. The pad is 59 px across at wide widths and 68 px at 540 px and below. The individual controls are 23 px and 26 px, respectively. Plan handles are separate circles for rotation, elevation, size, and height.

## Motion & Micro-interaction

**Turn right** changes the camera angle without changing the selected furniture or its coordinates. A furniture edit updates the footprint, clearance readout, and 3D model. **Undo** restores the furniture's state before the edit and leaves the current view in place. Show the result on the object as the view changes. Keep the `look` and `move` cursor states distinct on `.rp-view-canvas` so furniture movement does not look like a camera change.

## Voice & Content Strategy

In `.rp-plan-readout`, name the selected piece and show its coordinates. Name the neighboring object in the clearance readout so the distance does not look like a room-wide minimum. Use `.rp-view-scope` for camera mode and level scope. Use `#studio-status` for the last command result, such as **Undid: Modify Sofa**. Do not put edit confirmation in the camera scope label.

## Components

- **Furniture row and footprint.** The furniture row and the SVG footprint share the item ID, such as `sofa`. The table exposes `aria-pressed`, the plan adds an outline and handles, and the 3D canvas names the selected piece. In `plan-editor.js`, the plan selection outline uses a 1.6 px non-scaling stroke in `primary` (`#1769B5`).
- **3D navigation.** `.rp-view-tools` groups the camera controls. In `perspective.js`, the renderer, ray picking, and the selection box use the same object geometry. You can enter an exact edit in **Modify furniture** instead of dragging the model.
- **Edit result.** `plan-editor.css` places the numeric readout next to the plan. When the sofa moved from X 195 cm to X 215 cm, its clearance from the Coffee table went from 81.2 cm to 75.8 cm. Undo restored the original position and clearance.

## Do's and Don'ts

- Keep the plan readable when the camera turns. Apply rotation to the camera or the furniture as requested, never to both.
- Use the same selection through the list, plan, and 3D view. Do not make a view change an Undo entry.
- Keep row fills, object handles, and keyboard focus separate. Do not infer photorealistic rendering or real-world clearance from this local model.
