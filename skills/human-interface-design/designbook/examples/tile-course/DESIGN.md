---
version: alpha
name: Tile course
description: A measured front elevation for setting out glazed tile around fixed openings.
colors:
  primary: "#C8102E"
  selected-paper: "#FFF1F2"
  ink: "#181B1D"
  secondary-ink: "#4D555A"
  paper: "#FFFFFF"
  panel: "#F9F9F9"
  drawing-paper: "#EEF0E9"
  rule: "#CDD3D6"
  dimension-rule: "#626D74"
  focus: "#125AA9"
  glaze: "#426D6B"
  glaze-deep: "#375E5D"
  glaze-light: "#537C79"
  glaze-fallback: "#658783"
  glazed-joint: "#233E40"
  grout-floor: "#172E2F"
  glaze-rim: "#699187"
  glaze-edge: "#203836"
  glaze-glint: "#E3F4DB73"
  glaze-falloff: "#102A2A5C"
  cut-body: "#B6B1A0"
  cut-ink: "#293432"
  window-reveal: "#E7E6E1"
  short-cut: "#EDAE79"
  dimension-ink: "#1F3438"
  warning-paper: "#FEE6CF"
  warning-ink: "#812F17"
typography:
  body:
    fontFamily: system-ui
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.45
  drawing-id:
    fontFamily: ui-monospace, SFMono-Regular, Consolas, monospace
    fontSize: 13px
    fontWeight: 750
  dimension-chain:
    fontFamily: ui-monospace, SFMono-Regular, Consolas, monospace
    fontSize: 11px
    fontWeight: 650
  measurement:
    fontFamily: ui-monospace, SFMono-Regular, Consolas, monospace
    fontSize: 12px
    fontWeight: 700
    lineHeight: 1.25
  narrow-measurement:
    fontFamily: ui-monospace, SFMono-Regular, Consolas, monospace
    fontSize: 11px
    fontWeight: 700
    lineHeight: 1.25
spacing:
  plot-inset-left: 27px
  plot-inset-right: 18px
  narrow-plot-inset-left: 23px
  narrow-plot-inset-right: 20px
  narrow-control-height: 44px
  datum-target-width: 44px
  set-out-row-minimum: 48px
rounded:
  control: 0px
components:
  drawing-paper:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
  drawing-id:
    typography: "{typography.drawing-id}"
  drawing-metadata:
    textColor: "{colors.secondary-ink}"
  sheet-rule:
    backgroundColor: "{colors.rule}"
  dimension-stroke:
    backgroundColor: "{colors.dimension-rule}"
  dimension-chain:
    typography: "{typography.dimension-chain}"
    backgroundColor: "{colors.drawing-paper}"
    textColor: "{colors.dimension-ink}"
  measurement-field:
    typography: "{typography.measurement}"
    backgroundColor: "{colors.panel}"
  narrow-measurement-field:
    height: "{spacing.narrow-control-height}"
  schedule:
    backgroundColor: "{colors.panel}"
  origin-track:
    backgroundColor: "{colors.drawing-paper}"
    textColor: "{colors.dimension-ink}"
    typography: "{typography.dimension-chain}"
  focus-ring:
    backgroundColor: "{colors.focus}"
  set-out-row:
    height: "{spacing.set-out-row-minimum}"
  selected-set-out:
    backgroundColor: "{colors.selected-paper}"
  cut-reference:
    backgroundColor: "{colors.dimension-ink}"
    textColor: "{colors.paper}"
  wall:
    backgroundColor: "{colors.grout-floor}"
  grout-seam:
    backgroundColor: "{colors.glazed-joint}"
  tile-face:
    backgroundColor: "{colors.glaze}"
  tile-rim:
    backgroundColor: "{colors.glaze-rim}"
  tile-edge:
    backgroundColor: "{colors.glaze-edge}"
  deep-tile-face:
    backgroundColor: "{colors.glaze-deep}"
  light-tile-face:
    backgroundColor: "{colors.glaze-light}"
  glaze-reflection:
    backgroundColor: "{colors.glaze-glint}"
  glaze-shade:
    backgroundColor: "{colors.glaze-falloff}"
  flat-tile-face:
    backgroundColor: "{colors.glaze-fallback}"
  opening:
    backgroundColor: "{colors.window-reveal}"
  cut-piece:
    backgroundColor: "{colors.cut-body}"
  cut-hatch:
    backgroundColor: "{colors.cut-ink}"
  short-piece:
    backgroundColor: "{colors.short-cut}"
  dimension-label:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.dimension-ink}"
    typography: "{typography.measurement}"
  narrow-dimension-label:
    typography: "{typography.narrow-measurement}"
  short-dimension-label:
    backgroundColor: "{colors.warning-paper}"
    textColor: "{colors.warning-ink}"
    typography: "{typography.measurement}"
  apply-width:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
  datum-grip:
    width: "{spacing.datum-target-width}"
    height: "{spacing.datum-target-width}"
---

# Tile course

## Overview

In [Tile Course](../index.html#app=tile-course), a tile setter adjusts the set-out while checking the two returns and the window jambs. Choose the wall before you edit. Read the cut intervals and their widths on the front elevation.

## Colors

Use opaque green-gray drawing paper behind the elevation and white behind the origin controls. Give **Apply** the same outline and neutral fill as the other secondary controls. Mark the selected set-out with a check and a red edge.

Hatch cut faces on a matte body tone. For a piece under 15 cm in the inspected course, add an orange fill, a solid bar, and a triangle beside its width. Use a separate blue outline for keyboard focus.

## Typography

Use system sans-serif for controls and location names. Use monospaced type for wall IDs, dimensions, and origins. State centimetres on the opening, the total span, the origin field, and the cut schedule.

## Layout

Place **Target wall**, **Inspect course**, and **Undo** above the front elevation. Use one scale for the horizontal and vertical dimensions. Put each cut width beside its interval in the inspected course. Keep **Left cut**, **Set**, and **Cancel** directly below the origin marks.

Keep the cut schedule and wall-width controls below the drawing. Use **Cut schedule** and **Elevation** to move between them without changing the active wall or the inspected course. Keep the three comparison strips together on one shared axis.

In Interface Studio, omit the gallery masthead. Fit the elevation to both the available width and height. At 320 × 360 px, keep the elevation, cut widths, and origin controls in view when the wall width changes. At shorter heights, preserve a readable drawing and reach the controls by scrolling inside the window.

## Elevation & Depth

Give the glazed faces a narrow light rim on the upper and left edges. Shade the opposite edges to separate the finish from the grout. Use a shallow inset rule for the opening. Keep the front projection, hatch, and dimension marks flat.

Use flat tile faces when the browser requests more contrast or less transparency. In forced colors, keep dashed cut edges, the short-piece bar, and the short-cut triangle. A sliver can be too narrow to show its hatch. Keep its bracket and width visible. The glaze and paint gaps do not specify grout widths or tolerances.

## Shapes

Keep the tile faces and controls square. Separate the comparison rows with rules. Mark the committed origin with a filled square and a solid line. Mark the proposed origin with a hollow diamond and a dashed line. Keep the diamond on a lower baseline so both shapes remain visible when their horizontal positions match.

## Motion & Micro-interaction

Move the joints, dimension brackets, and width labels with the proposed origin. Do not ease or interpolate widths. On release or **Set**, move the square to the committed position and remove the diamond. On cancellation, remove the diamond and restore the committed joints. These cues do not require animation.

## Voice & Content Strategy

Name the wall, the inspected course, and the opening. Show **No cuts** in the schedule and comparison when a course contains only full tiles. Keep the exclusions for grout, perimeter gaps, and saw kerf below the legend.

## Components

**Front elevation.** On **A–01 · Sink wall**, the 248 cm dimension chain reads 63, 90, and 95 cm. Show **W01** at 63–153 cm. Hide it at wall widths below 180 cm. **B–02 · Return wall** starts at 180 cm with **W02** at 70–110 cm. Hide it at widths below 140 cm. The opening geometry does not change with the set-out.

**Cut dimensions.** Bracket the actual cut interval. Lead from its centre to the width tag. On a narrow wall, let the tags extend into the paper margins. Keep the course numbers and height dimension beyond those tags. Keep the warning off a piece exactly 15 cm wide.

**Origin.** Drag the tilework or the square's 44 × 44 px grip. Use the arrow keys on the grip to propose 1 cm steps. Use **Left cut** for 0.05 cm steps. **Set**, Enter in **Left cut**, and drag release each commit once. **Cancel**, Escape, pointer cancellation, and an inactive or hidden Studio window discard the proposed origin. Wall changes discard the proposal and preserve both committed set-outs. **Undo** restores the wall touched by the last committed edit without changing the inspected course.

**Wall width and set-out.** **Apply** and **Sample widths** change only the active wall. Keep **Full tile first**, **Balanced ends**, and **Custom datum** available below the drawing. The schedule lists the inspected course from left to right.

## Do's and Don'ts

- Keep the elevation and schedule tied to the same inspected course.
- Preserve the opening when the origin moves. Do not scale either side independently.
- Move a label instead of widening a cut to fit it.
