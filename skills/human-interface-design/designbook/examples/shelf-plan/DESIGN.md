---
version: alpha
name: Shelf Plan
description: Check how ceramic pieces fit on a workshop shelf before moving them.
colors:
  paper: "#FBFAF7"
  ink: "#252722"
  primary: "{colors.ink}"
  muted: "#595C53"
  rule: "#D3D1C8"
  bench: "#F2F0E9"
  field: "#ECECE5"
  selection: "#E4EDF0"
  accent: "#24546A"
  warning: "#922F27"
  hatch: "#F7E7DC"
  timber: "#C7AA81"
  hardware: "#646C61"
typography:
  command:
    fontFamily: system-ui
    fontSize: 13px
    fontWeight: 600
  dimension:
    fontFamily: system-ui
    fontSize: 11px
    fontWeight: 650
spacing:
  command-target: 36px
  view-toolbar: 44px
  compact-view-toolbar: 36px
  measure-strip: 70px
  compact-measure-strip: 51px
rounded:
  command: 4px
components:
  work-area:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
  stage:
    backgroundColor: "{colors.field}"
  shelf-deck:
    backgroundColor: "{colors.timber}"
  shelf-support:
    backgroundColor: "{colors.hardware}"
  profile-tray:
    backgroundColor: "{colors.bench}"
  station-divider:
    backgroundColor: "{colors.rule}"
  selected-control:
    backgroundColor: "{colors.selection}"
    textColor: "{colors.accent}"
  axis-label:
    textColor: "{colors.muted}"
    typography: "{typography.dimension}"
  overrun:
    backgroundColor: "{colors.hatch}"
    textColor: "{colors.warning}"
    typography: "{typography.dimension}"
  tool-button:
    textColor: "{colors.ink}"
    typography: "{typography.command}"
    height: "{spacing.command-target}"
    rounded: "{rounded.command}"
  place-button:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.paper}"
    height: "{spacing.command-target}"
    rounded: "{rounded.command}"
---

# Shelf Plan

## Overview

[Shelf Plan in Interface Studio](../index.html#app=shelf-plan) is a workshop tool for testing the position and spacing of ceramics before moving them. Select a level, pick a profile, and position a draft on the actual shelf model. Depth is 22 cm and width is 60 cm on each level. Use 2 cm between the rectangular footprints of adjacent ceramics. Heights show the forms of the pieces. The fit check does not account for height, stacking, or load.

The [PlanoHero manual layout workflow](https://helpdesk.planohero.com/en/article/manual-product-layout-2q79ez/) provides the shelf number, the profile tray, and the path to placing a piece. [SketchUp's camera controls](https://help.sketchup.com/en/sketchup/viewing-model) inform the distinction between view history and edit history. Shelf Plan lets you place and inspect pieces directly in the orbit view, not just in an orthographic view.

## Colors

Use the neutral field behind the model and paper behind the fixed measurement axes. Reserve blue for the active shelf, the chosen profile, and the draft footprint. The active controls have an underline as well as a tinted fill. A dashed footprint identifies a draft, while corners mark a selected committed piece. Use red hatching for the boundary violation and a short instruction for a spacing conflict. Keep focus as a separate dark outline.

## Typography

Use 13 px system sans-serif for commands and 11 px for measurements. Use tabular numerals for values. The shelf width and depth labels carry the `cm` unit. The toolbar and profile tray stay subordinate to the model and the fit measurements.

## Layout

Keep one work area for **3D**, **Front**, and **Top**. The shelf navigator shows all four levels and their contents in miniature. Only the selected level appears at working size. Other shelves cannot block the selected deck or the ceramics you are placing. The model, selection, and draft keep the same coordinates and IDs when you change the view.

Put the measurement strip directly below the model. The viewport fits the shelf and the draft, including its overhang, as you orbit. Put the level navigator above the model and the profile tray below the measurements at 730 px and narrower. At 320 × 360 px, all levels and profiles, both axes, the selected model, and the placement controls share one view. Interface Studio provides the window title. [Direct mode](../shelf-plan.html) adds only the title and the gallery link.

## Elevation & Depth

Use an upper-left light on the timber and the ceramic meshes. The satin glazes carry a reflection along the surface; the stoneware and raku glazes spread it. Keep the grain aligned with the deck, shade the supports separately, and mark contact under the feet of the ceramics. A handle has a hole you can see through when it turns toward you. The 3D view uses perspective. Front and Top use orthographic projections of the same geometry.

## Shapes

Keep buttons at a 4 px corner radius. Keep the fixture edges square and the position marks thin. The model uses the ceramic geometry at the chosen orientation, including its mouth and handle. Fit uses its rectangular footprint. The proposed piece has a translucent body and dashed edges at deck level. A hatched strip starts at the actual boundary, not at the start of the proposed piece.

## Motion & Micro-interaction

Orbit and draft placement track the pointer without easing. Press **Place** to settle a new piece onto the deck over 145 ms. A confirmed move travels between its prior and new coordinates. Undo reverses the edit without changing the camera. With reduced motion, show the final placement without animation. The active gesture stops when the window becomes inactive or invisible. The committed contents and edit history remain unchanged.

## Voice & Content Strategy

Use **Now** for the current distance between the last occupied edge and the shelf stop. Use **After** for the projected distance, or the amount over the stop. This measurement does not add up gaps between pieces. **Exact fit** means an allowed draft reaches the width stop. **Full** means a committed piece reaches that stop. The depth axis reports the remaining distance in centimeters, including zero.

## Components

**Profile tray.** Click or tap a profile to start a draft at the end of the row. You can also drag the profile onto the deck. Dropping it sets the proposed position without committing it. Select a different level to use the same profile at the end of that level.

**Shelf and inspector.** Click or tap a ceramic to inspect it. Use **Inspect committed ceramic** to select it without pointing at the model. **Move** opens a draft with the same ID and leaves the original piece in place. **Remove** opens a removal draft. **Apply move** and **Confirm removal** commit those edits.

**Placement.** Tap the deck or drag the draft to position it. In Front, the shelf edge changes X and leaves depth unchanged. During placement, the coordinate fields replace the committed-piece selector. Use X and D to set the left and front edges in centimeters. **Rotate** changes the orientation by 90° without moving that corner. While the model has focus, the arrow keys move the draft by 1 cm and Enter commits it. Escape cancels a gesture or, when no gesture is active, cancels the draft. Undo cancels any active gesture before it restores the previous placement.

**Camera.** Drag the 3D background to orbit. Hold Alt to orbit from anywhere on the 3D model. Use the two orbit buttons to turn without dragging. With focus on the model, arrow keys orbit when there is no placement draft. Alt plus an arrow key also orbits with a draft. **Previous view** returns to the previous camera. **Undo**, or Command or Control plus Z outside the coordinate fields, reverses an edit.

## Do's and Don'ts

- Keep the committed piece at its original coordinates until the move succeeds.
- In the width fixture, two 26 cm platters occupy 0–26 cm and 28–54 cm. A cup at 56–68 cm leaves the current reading at 6 cm and hatches only 60–68 cm on the width axis.
- In the depth fixture, turning a 26 × 16 cm platter at D = 0 by 90° hatches only 22–26 cm on the depth axis.
- Do not infer centimeters from pixel distances in the orbit view. Read the straight axes or the coordinates.
- Do not add an edit to history when you change a view, cancel a draft, or try to place a piece that does not fit.
