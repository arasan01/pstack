---
version: alpha
name: Sketch Plane
description: Inspect a bracket, edit its source sketch, and check horizontal bore fit.
colors:
  primary: "#3B37BD"
  sheet: "#FFFFFF"
  drawing: "#F8F9FC"
  chrome: "#F5F6F8"
  feature-bar: "#ECEEF4"
  viewport: "#E6ECEF"
  face: "#B8CBD4"
  reverse-face: "#A5BBC6"
  selected-face: "#A5ABD0"
  separator: "#D7DAE2"
  field-border: "#7D8594"
  stock-light: "#F4F6FB"
  stock-shade: "#D3DAE8"
  bevel-light: "#FFFFFF"
  bevel-shade: "#96A2B9"
  bore-shade: "#7E8AA1"
  contour: "#292E3C"
  reference-line: "#606B7E"
  request-line: "#535C6B"
  text: "#1D2028"
  secondary: "#535C6B"
  quiet: "#646C7A"
  preview: "#EEEDFF"
  gauge: "#E4F1E9"
  gauge-limit: "#38745E"
  match: "#1F5E48"
  editor: "#F5F6F8"
  error: "#9B3523"
  focus: "#0069C8"
typography:
  interface:
    fontFamily: system-ui, sans-serif
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.4
  document-title:
    fontFamily: system-ui, sans-serif
    fontSize: 15px
    fontWeight: 650
    letterSpacing: -0.015em
  annotation:
    fontFamily: ui-monospace, SFMono-Regular, Consolas, monospace
    fontSize: 11px
  measurement:
    fontFamily: ui-monospace, SFMono-Regular, Consolas, monospace
    fontSize: 11px
    fontWeight: 700
  applied-width:
    fontFamily: ui-monospace, SFMono-Regular, Consolas, monospace
    fontSize: 17px
    fontWeight: 700
  width-preview-label:
    fontFamily: system-ui, sans-serif
    fontSize: 11px
    fontWeight: 600
  fit-verdict:
    fontFamily: system-ui, sans-serif
    fontSize: 13px
    fontWeight: 650
spacing:
  toolbar-min-height: 43px
  toolbar-command-height: 34px
  feature-bar-min-height: 41px
  camera-control-height: 32px
  fit-strip-min-height: 43px
  contour-stroke: 2px
  projection-stroke: 0.9px
  dimension-stroke: 1.25px
  gauge-stroke: 1.25px
  drag-target-width: 32px
  width-button-height: 36px
  touch-control-height: 44px
  editor-control-height: 36px
  selector-height: 32px
rounded:
  width-button: 8px
  reference-selector: 8px
components:
  drawing-sheet:
    backgroundColor: "{colors.drawing}"
    textColor: "{colors.text}"
    typography: "{typography.interface}"
  feature-bar:
    backgroundColor: "{colors.feature-bar}"
    textColor: "{colors.text}"
    height: "{spacing.feature-bar-min-height}"
  sketch-action:
    backgroundColor: "{colors.text}"
    textColor: "{colors.sheet}"
    rounded: "{rounded.width-button}"
    height: "{spacing.camera-control-height}"
  camera-control:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.text}"
    rounded: "{rounded.width-button}"
    height: "{spacing.camera-control-height}"
  part-viewport:
    backgroundColor: "{colors.viewport}"
  part-face:
    backgroundColor: "{colors.face}"
  reverse-face:
    backgroundColor: "{colors.reverse-face}"
  selected-face:
    backgroundColor: "{colors.selected-face}"
  bracket-profile:
    backgroundColor: "{colors.stock-light}"
  request-label:
    typography: "{typography.annotation}"
  width-button:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.primary}"
    typography: "{typography.applied-width}"
    rounded: "{rounded.width-button}"
    height: "{spacing.width-button-height}"
  width-preview:
    backgroundColor: "{colors.preview}"
    textColor: "{colors.primary}"
    typography: "{typography.width-preview-label}"
    rounded: "{rounded.width-button}"
  command-bar:
    backgroundColor: "{colors.chrome}"
    height: "{spacing.toolbar-min-height}"
  drafting-toggle:
    textColor: "{colors.text}"
    rounded: "{rounded.width-button}"
    height: "{spacing.toolbar-command-height}"
  target-window:
    backgroundColor: "{colors.gauge}"
  pitch-span:
    typography: "{typography.measurement}"
    textColor: "{colors.text}"
  fit-match:
    textColor: "{colors.match}"
    typography: "{typography.fit-verdict}"
  fit-miss:
    textColor: "{colors.error}"
    typography: "{typography.fit-verdict}"
  numeric-editor:
    backgroundColor: "{colors.editor}"
    textColor: "{colors.text}"
    rounded: "{rounded.width-button}"
  apply-width:
    backgroundColor: "{colors.text}"
    textColor: "{colors.sheet}"
    rounded: "{rounded.width-button}"
  numeric-error:
    textColor: "{colors.error}"
  reference-selector:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.text}"
    rounded: "{rounded.reference-selector}"
    height: "{spacing.selector-height}"
  editor-hint:
    textColor: "{colors.quiet}"
---

# Sketch Plane

## Overview

Use [Sketch Plane in Interface Studio](../index.html#app=sketch-plane) to fit an angle bracket to a mating plate. Mechanical designers use the solid to inspect faces and bores. They edit the generating sketch to change the width. The origin and bore H1 stay fixed. Bore H2 follows the right edge. Only the horizontal distance between bore centers determines fit.

## Colors

Use cool gray for the command bar and fit strip. Set the steel blue part against a lighter viewport. Use a darker edge and a brighter face to identify depth. Give the selected face or bore a stronger outline and report its name in the feature bar. Keep the keyboard focus outline separate.

Draw the sketch profile in satin gray on a near-white drawing. Reserve indigo for the moving edge and width dimension. Mark the requested endpoint with a gray dashed line when Snap places the edge elsewhere. Use green for the tolerance limits and rust for a signed miss or rejected input. Draw a 2 px dashed blue focus outline with a 2 px offset on controls.

## Typography

Use system sans serif for commands and monospace for dimensions. Set the width value at 17 px and the rail readings at 11 px. Use smaller type for the width unit. Separate the **Preview** label from the number with a rule. Keep **Diagonal** smaller than **ΔX** and outside the fit verdict.

## Layout

The Studio window title identifies the tool. Inside the window, put width history beside the drafting toggles. Keep the linked feature and its action together above one viewport. Start with the part and its view controls. Replace the part with its normal projection after **Edit Sketch 01**. Put the plate selector and tolerance below both views.

In Part, reserve a comparison strip below the scrollable viewport. Keep the selected plate, measured ΔX, and fit verdict on the same line at 320 × 360 CSS px. Put the tolerance and diagonal on a quieter second line. At shorter heights, let the view and comparison strip scroll together. Do not cover the part with readouts.

Reserve a lane beside the sketch dimension for the request editor. Opening the editor does not move the origin or bore projections. Stack a solid measured rail and a dashed mating rail below the bracket. Start both rails on H1 and use the same scale. Size the scale to the 40 to 90 mm envelope, not the current width.

Wrap controls and allow vertical scroll in a short window. Keep the origin and H1 visible when the drawing narrows. Abbreviate **H1 · Fixed** to **H1** when the full label would reach the shoulder. Keep the H1 projection and the accessible description of the fixed bore. **Constraints** hides the diameter and height annotations without hiding the datum or bore labels.

## Elevation & Depth

Use [directional light and flat measurement marks](../../../visual-design/material-light.md#choose-which-parts-need-material). In Part, the stepped outline extends through 8 mm of stock. Shade the vertical faces and bore walls separately. Move the near rim, far opening, and walls together as the part turns. Allow selection of visible face or bore material. An empty ray through a bore does not select a hidden surface.

In Sketch, light the top and left edges. Shade the lower edge and shoulder. Keep the bevel inside the contour and limit it to 6 CSS px. This relief does not represent another dimension. Leave the drafting marks in the sketch plane.

Keep the dimensions, axes, projections, and pitch rails in the same flat drawing. Place the indigo moving edge and grip over the stock relief and reference marks. Turn each tolerance cap away from its limit so the cap stays visible without widening the interval. In forced colors, remove the relief and retain the line patterns, grip shapes, labels, and focus outline.

## Shapes

Mark the origin with an open circle. At the moving corner, use an outlined 8 px square for the committed width and a filled 10 px diamond for a draft. Give both states the same 32 px wide invisible edge target. Use an 8 px radius for controls. Use 44 px targets for touch controls and leave a scroll lane beside the spatial viewport.

Capture horizontal touch adjustments only inside the edge target. Keep the surrounding drawing available for vertical scrolling.

## Motion & Micro-interaction

Move the right edge, H2, and the measured rail endpoint together. Follow the pointer directly during a drag or orbit. For discrete width changes, move the geometry over 140 ms. When a new change interrupts the motion, start at the position on screen. With reduced motion, place the geometry at the new position without animation. The origin, H1, and mating rail do not move in a width edit.

Enter or pointer release commits one width change. Escape discards only the width draft. After numeric entry, return focus to the width dimension. If Studio hides or deactivates the window, release pointer capture and cancel the width drag. Keep the numeric draft, width history, selection, and preferences. Do not move focus in response to Studio.

Keep the last 3D orientation and scale on return to the part. **View** changes orientation. **Fit view** resets magnification without rotating the part. Neither operation enters width history.

## Voice & Content Strategy

Name the selected entity and link it to **Extrude 01**. Use **Edit Sketch 01** to enter the editor and **Part & measure** to return. Label the measured and mating rails separately, even when their values match. Use "Pitch matches" for a match and a signed distance for a miss. Keep rejected text in the field and show the valid range beside it.

## Components

- **Part viewport.** Drag to orbit and tap or click a visible face, bore wall, or rim. With keyboard focus in the viewport, use arrows to orbit, Shift plus arrows to aim, and Enter to select. Use the view menu to recover a standard orientation. Keep the paint order and pick order the same.
- **Measure X.** Identify H1 and H2 on the solid and draw their projections to the common X span. Keep these marks separate from the selected face outline. Do not draw bore locators through a side face in an edge-on view.
- **Width dimension.** Show the committed width as **W** and the proposed geometry as **W′ Preview**. Draw a dashed request endpoint only when Snap changes the proposed width. Changing Snap alone does not change the committed width.
- **Bore projection.** Extend H1 to both rails and H2 to the measured rail. Move the measured endpoint with H2. Use a short leader to connect the H2 label to its bore without breaking the right edge.
- **Tolerance window.** Center the window at H1 plus the selected mating pitch. Draw the ±0.5 mm limits to scale. Changing the plate moves the mating rail endpoint, not the bracket.
- **Exact editor.** Put the requested value in the field and the pre-edit width beside the range. Show the snapped width on the dimension, not in the request field. Fill only the apply button with dark ink within the editor. Preserve the error border and focus outline when both apply.

## Do's and Don'ts

- Keep the origin, the width, and both pitch rails in the same drawing.
- Show the requested 77 mm and applied 66 mm beside the 75 mm preview. Give measured ΔX of 58 mm its own solid rail. Keep the selected 58 mm mating pitch on the dashed rail. Treat the 59.44 mm diagonal as supplemental.
- Do not magnify the tolerance window at narrow widths. Keep the signed verdict available when the limits are too close to read by position.
- Keep camera changes, Snap, plate choice, and constraint visibility out of width history. One Undo after committing 75 mm restores the original 66 mm.
