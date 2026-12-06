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

## Colors

Use `paper` for the measured area (`.rp-map`) and `field` around the 3D view (`.rp-perspective`). The floor and furniture keep their material colors. The selected table row uses a pale blue fill (`.rp-furniture-table tr[data-selected=true]`), the plan draws a darker outline and white handles, and the 3D view draws a blue wire box around the model. The row and its text have 10.83:1 contrast. Keep the selected shape visible without painting the furniture solid blue.

Use a separate focus outline on the actual control. The 3D canvas uses `.rp-view-canvas:focus-visible`, a 2 px inset outline, rather than the object's wire box. A pressed toolbar control uses `--studio-selection`. A focused pane uses the thinner `--studio-accent` edge.

## Typography

Keep the interface in the system stack from `studio.css`. Set the furniture table and plan readout at 11 px with tabular numerals. Right-align dimension columns and keep the units with their values. The plan readout text and background have 9.23:1 contrast.

## Layout

`.studio-workspace` puts the Catalog and furniture schedule to the left and the Plan above the 3D view to the right. The vertical divider between columns is 7 px and the horizontal divider is 6 px. `.rp-map` reserves 25 px for the vertical ruler and 22 px for the horizontal ruler. At 740 px and below, stack Plan and 3D at full width. **Panes** opens the library as an overlay instead of dropping either view. Close it before judging their correspondence. At 390 × 844, the two panes measured about 351 px and 375 px high. The selected sofa's readout used two lines; below 520 px the readout can scroll within 44 px.

## Elevation & Depth

The plan has no perspective. Use the 3D view for occlusion, item height, and the position of furniture relative to walls. The model draws the selection as a box in the scene, not in screen space. Give depth to floating menus and the compact library, where shadows clarify overlap. Keep the plan, schedule, and view rectangular and flush with their dividers.

## Shapes

Use 3 px corners on level tabs and 4 px corners on toolbar buttons. Keep the camera pad circular (`.rp-view-tools`, `border-radius: 50%`) with directional controls. The pad is 59 px across at wide widths and 68 px at 540 px and below. The individual controls are 23 px and 26 px, respectively. Plan handles are separate circles for rotation, elevation, size, and height.

## Motion & Micro-interaction

**Turn right** changes the rendering angle, not the selected furniture or its coordinates. A furniture edit updates the footprint, clearance readout, and model. **Undo** restores the furniture edit without restoring the earlier view. Show the result on the object as the view changes. Keep the `look` and `move` cursor states distinct on `.rp-view-canvas`; movement feedback must not imply a camera change.

## Voice & Content Strategy

Use the selected piece and its coordinates in `.rp-plan-readout`. Name the neighbor in the clearance text so a distance does not look like a room-wide minimum. Use `.rp-view-scope` for camera mode and level scope. Use `#studio-status` for the last command result, such as **Undid: Modify Sofa**. Do not put edit confirmation in the camera scope label.

## Components

- **Furniture row and footprint.** The furniture row and the SVG footprint share the item ID, such as `sofa`. The table exposes `aria-pressed`, the plan adds an outline and handles, and the 3D canvas names the selected piece. In `plan-editor.js`, the plan selection outline uses a 1.6 px non-scaling stroke in `primary` (`#1769B5`).
- **3D navigation.** `.rp-view-tools` is the camera control group. In `perspective.js`, the renderer, ray picking, and the selection box use the same object geometry. The exact edit can also be entered in **Modify furniture** without dragging the model.
- **Edit result.** `plan-editor.css` keeps the numeric readout next to the plan. A sofa moved from X 195 cm to X 215 cm showed a clearance change from 81.2 cm to 75.8 cm against the Coffee table. Undo brought both original values back.

## Do's and Don'ts

- Keep the plan readable when the camera turns. Apply rotation to the camera or the furniture as requested, never to both.
- Use the same selection through the list, plan, and 3D view. Do not make a view change an Undo entry.
- Keep row fills, object handles, and keyboard focus separate. Do not infer photorealistic rendering or real-world clearance from this local model.
