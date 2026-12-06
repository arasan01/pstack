---
version: alpha
name: Gauge bench
description: An inspection station for measuring and recording three outside diameters on a turned locator pin.
colors:
  primary: "#224BD2"
  ink: "#1F2533"
  muted: "#515C70"
  paper: "#F4F5F8"
  sheet: "#FFFFFF"
  selection-wash: "#E8EDFC"
  tolerance: "#E3E9F0"
  failure: "#9D2B22"
  failure-wash: "#FFF1EF"
  cad: "#26343C"
  cad-text: "#F3F4F1"
  cad-muted: "#C1CDD0"
  cad-light: "#3A4951"
  plan: "#F8D68E"
  cad-hold: "#692A22"
  cad-hold-paper: "#FFF1DF"
typography:
  live:
    fontFamily: system-ui
    fontSize: 30px
    fontWeight: 650
    lineHeight: 1
    letterSpacing: -0.035em
  compact-live:
    fontFamily: system-ui
    fontSize: 24px
    fontWeight: 650
    lineHeight: 1
    letterSpacing: -0.035em
  model-label:
    fontFamily: ui-monospace
    fontSize: 11px
    fontWeight: 700
  scale:
    fontFamily: ui-monospace
    fontSize: 10px
    fontWeight: 400
    lineHeight: 11px
rounded:
  square: 0px
spacing:
  control-target: 44px
  station-face: 24px
  capture-target: 48px
components:
  job-toolbar:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
  job-summary:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.muted}"
  locator:
    backgroundColor: "{colors.cad}"
    textColor: "{colors.cad-text}"
  cad-caption:
    textColor: "{colors.cad-muted}"
  station-acknowledgment:
    backgroundColor: "{colors.cad-light}"
  station:
    backgroundColor: "{colors.cad}"
    textColor: "{colors.cad-text}"
    rounded: "{rounded.square}"
    height: "{spacing.control-target}"
  station-face:
    height: "{spacing.station-face}"
  selected-station:
    textColor: "{colors.plan}"
  planned-hit:
    backgroundColor: "{colors.cad}"
    textColor: "{colors.plan}"
    typography: "{typography.model-label}"
  section-label:
    textColor: "{colors.primary}"
  saved-exception:
    backgroundColor: "{colors.cad-hold-paper}"
    textColor: "{colors.cad-hold}"
  live-reading:
    textColor: "{colors.ink}"
    typography: "{typography.live}"
  compact-live-reading:
    textColor: "{colors.ink}"
    typography: "{typography.compact-live}"
  ruler:
    backgroundColor: "{colors.paper}"
    typography: "{typography.scale}"
    height: "{spacing.control-target}"
  tolerance-band:
    backgroundColor: "{colors.tolerance}"
  live-exception:
    backgroundColor: "{colors.failure-wash}"
    textColor: "{colors.failure}"
  capture:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.sheet}"
    rounded: "{rounded.square}"
    height: "{spacing.capture-target}"
  command:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.square}"
    height: "{spacing.control-target}"
  records:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
  selected-record-cell:
    backgroundColor: "{colors.selection-wash}"
    textColor: "{colors.ink}"
---

# Gauge bench

## Overview

In [Gauge bench](../index.html#app=gauge-bench), an inspector checks three outside diameters on each turned locator pin. The nominal CAD identifies the land and shows its planned contacts. The flat instrument compares the simulated live diameter with the drawing limits. Only captured readings enter the lot records.

## Colors

Use a dark field around the CAD and a white field for the live instrument and lot records. Use the CAD text color for enabled view commands and unselected stations. Draw each station face with a `#63737B` border, and mark selection with a thicker bottom edge. Hover and press change the button background. Use a `#0D34B5` focus outline on light surfaces and the planned hit color on the dark CAD field. Separate work areas with `#D5D7E0` rules. Use `#596779` for instrument borders, ticks, and contact outlines.

Use a dashed radial path and numbered circles for planned hits. Use a square cross for a saved exception on its land, and include the land and saved value in the flat Hold line. Use a solid needle and a hatched span for a live overrun. A saved exception and an in-tolerance live reading can appear together.

In increased contrast, replace the CAD shading with stronger contour and land boundaries. In forced colors, draw the same geometry against `Canvas` with `CanvasText` edges and contact lines. Use `CanvasText` for enabled CAD controls, hover or press underlines, the needle, and the outer keyboard focus outline. Pair `Highlight` with `HighlightText` on **Record** and **Replace**. Use `GrayText` for disabled controls.

## Typography

Use a 14 px system font with a line height of 1.4 for body text. Set the tabular live diameter at 30 px, or 24 px at compact widths. Set the unit smaller than the number. Use monospaced digits on the scale and in the lot table. Set both inclusive limits in bold on the scale.

## Layout

Keep the part, piece, and capture controls in the job bar. Put the saved Hold line below it. Give the CAD more width than the live instrument. Use a 16 px inset on the instrument and the lot records. At 650 px or less, use a 10 px inset and stack the CAD above the instrument. Keep the live detail, lower and upper limits, and capture controls ahead of the lot table. Let the work area scroll in short windows.

Between 300 px and 400 px wide and up to 390 px high, put the nominal caption in a 16 px top strip of the CAD field. Keep the rendered scene and its hit markers below the strip. Save height in the field and the magnified view rather than reducing button or ruler targets. At 400 px or less, use **Live · magnified** beside the feature name.

Use the physical order C, A, B in the station controls and lot table. Keep the selected letter next to the live feature name. The gallery link appears only in the direct page.

## Elevation & Depth

Render the pilot, shoulder, and barrel as one revolved part. Give the steel a broad satin highlight. Mark the boundary between A and B without cutting a step into the shared cylinder. Rotate the nominal geometry to reveal the far contact. The live diameter never changes the CAD.

At compact widths, remove the decorative slant. Fit the projected pin and exposed approach geometry inside the remaining height. Drawing, marker placement, and wall picking use the same projection.

In **Live contact · magnified**, the fixed face stays still. Move the opposing face, sample edge, and needle together. Keep dimensions, limits, and needle free of shadows. In higher contrast, flatten the steel jaw fills and remove reflections.

The jaw gradient uses `#EFF2EE` on its lit edge and `#54616B` on its shaded edge.

## Shapes

Use square controls. A station has a 24 px face inside a 44 px target. Keep selection inside the face and focus around the input target. Give all view commands, step buttons, and the range a 44 px target. Give **Record** and **Replace** a 48 px target.

## Motion & Micro-interaction

Track the pointer without easing, including when it reverses direction. A tap selects a land. A drag turns the view and does not select a land on release. **Cancel** returns a drag to its starting angle, including immediately after release. A window interruption cancels only an unfinished drag. **Opposite** turns 180° about the pin axis. **Reset** restores the default view.

With focus on the CAD, press C, A, or B to select a land. Use the arrow keys to turn, Home to reset, and Escape to cancel. Selection, camera, and records are independent of one another except that selecting a land moves its plan and live instrument into view.

Apply every 0.01 mm step to the live contact and ruler together. A station press or capture can get one 180 ms acknowledgment. A new edit, undo, or interruption clears it. Reduced motion removes the acknowledgment, not the new position or the selection.

## Voice & Content Strategy

Use **Live** for the current sample and **Hold** for a saved exception on the viewed piece. Put **GO** or **NO-GO** beside the live reading scale and give the size and direction of any overrun. Keep the lower limit, nominal, and upper limit visible. Name the piece and land in the capture and undo notices, including when the affected piece is not the viewed piece.

## Components

- **CAD.** Select the actual outside wall or use its station button. Draw the approach geometry for the selected nominal land. Depth hides contacts behind the part. The Hold cross marks the visible wall of the saved land, not a measured hit position.
- **Ruler.** Put a tick at each hundredth of a millimetre and lines at both inclusive limits. Hatch only the distance between the crossed limit and the needle. Drag the range, press its arrow keys, or use the step buttons to change the same live value.
- **Capture.** Record a new sample or replace a saved one. A first record advances to the next unfinished land. Enable **Next piece** after all three lands are recorded. **Undo** changes only the last recorded cell. It never navigates to the affected piece or land and never moves the view or changes a live reading.
- **Lot table.** Align values at the trailing edge. Show a dash for a missing result and a cross for a saved exception. Keep prior pieces in the session history.

## Do's and Don'ts

- Keep the last live reading if a range drag ends early. Canceling a CAD drag changes only the view.
- Do not resize the whole pin to show a hundredth of a millimetre. Only the labeled live contact exaggerates the deviation.
