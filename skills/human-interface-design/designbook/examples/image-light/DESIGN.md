---
version: alpha
name: Light Table
description: A photo editing workspace for checking whether a brightness adjustment clips highlights.
colors:
  chrome: "#303030"
  rail: "#262626"
  browser: "#232323"
  matte: "#191919"
  well: "#1B1B1B"
  edge: "#111111"
  rule: "#424242"
  rim: "#575757"
  ink: "#EDEDED"
  muted: "#BCBCBC"
  hover: "#393939"
  selected: "#171717"
  focus: "#A4C8FF"
  warning: "#FFAD4D"
  scope-fill: "#8C8C8C"
  scope-line: "#CFCFCF"
typography:
  workspace:
    fontFamily: system-ui
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.35
  tool:
    fontFamily: system-ui
    fontSize: 12px
    fontWeight: 650
  gain-value:
    fontFamily: system-ui
    fontSize: 13px
    fontWeight: 650
  clipping-value:
    fontFamily: system-ui
    fontSize: 15px
    fontWeight: 650
spacing:
  scope-height: 88px
  compact-scope-height: 80px
  compact-browser-width: 56px
  control-target: 44px
rounded:
  control: 3px
components:
  toolbar:
    backgroundColor: "{colors.chrome}"
    textColor: "{colors.ink}"
  photograph-matte:
    backgroundColor: "{colors.matte}"
  adjustments:
    backgroundColor: "{colors.rail}"
    textColor: "{colors.ink}"
  histogram:
    backgroundColor: "{colors.well}"
    height: "{spacing.scope-height}"
  edited-curve:
    backgroundColor: "{colors.scope-fill}"
  focus-ring:
    backgroundColor: "{colors.focus}"
  comparison-tool:
    backgroundColor: "{colors.chrome}"
    textColor: "{colors.ink}"
    typography: "{typography.tool}"
    rounded: "{rounded.control}"
    height: 28px
  active-comparison-tool:
    backgroundColor: "{colors.selected}"
    textColor: "#FFFFFF"
    rounded: "{rounded.control}"
  brightness-entry:
    backgroundColor: "{colors.well}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    typography: "{typography.gain-value}"
  clip-reading:
    textColor: "{colors.warning}"
    typography: "{typography.clipping-value}"
  browser:
    backgroundColor: "{colors.browser}"
    textColor: "{colors.ink}"
---

# Light Table

## Overview

[Light Table](../index.html#app=image-light) helps photographers check whether a brightness edit removes highlight detail. [Capture One's split viewer](https://support.captureone.com/hc/en-us/articles/360008828758-Comparing-images-with-the-Before-After-feature) is the model for inspecting the same patch of the photograph before and after an edit.

## Colors

Use neutral, opaque surfaces around the photograph and a dark well behind the histogram. A pressed view control has an inset border. A selected photo has a light frame, independent of the blue keyboard focus outline. Amber marks clipped pixels and readings. It also identifies the active warning icon.

## Typography

Use system text with tabular numerals for brightness, clipping, and axis values. Separate the brightness value from its percent suffix. Put each clipping percentage under its own label. In compact mode, set clipping readings to 13 px and keep the two values next to each other.

## Layout

Place **Original**, **Split**, and **Clip warning** in the toolbar. In a 1098 × 634 px work area, put the adjustment rail on the left, the fitted photograph in the center, and the Browser on the right. Put luminance, brightness, and clipping readings in that order in the rail. Keep the selected file name and its properties below the photograph.

At widths of 640 px or less, keep the Browser to the right of the photograph. Place luminance directly below the Viewer, beside brightness and both clipping readings. In short, narrow windows, reduce space around the instruments without shrinking the graph or the control targets. Keep the brightness label outside the slider's hit area so selecting the label focuses the slider without changing its value. At 320 × 360 px, keep the comparison, warning, histogram, brightness controls, and both readings in the initial view. Let shorter windows scroll without cropping the photograph.

At widths of 400 px or less, omit the file format from the caption and let the full credit wrap. The Studio window supplies the app name. The app toolbar contains work controls, not a second title.

## Elevation & Depth

Keep the matte and adjustment rail flat. Use a thin upper edge and short inset shadow on control faces to distinguish their raised and pressed states. Do not place a reflection, gradient, or glow over the photo, warning mask, or measurements. Put the comparison labels on small opaque plates at the edge of the photograph.

## Shapes

Use square corners on the photograph and histogram, and 3 px corners on button and field faces. Keep 44 px targets for the toolbar and brightness tools even when their faces are shorter. The one-pixel split seam spans the photograph. Its 25 px grip uses a 44 px wide input lane. Keep the grip inside the photograph at both endpoints.

## Motion & Micro-interaction

Move only the clipping edge when opening or closing a comparison. Keep each image at the same size and position. Move the edge in 140 ms and reverse from its visible position if the command changes. A drag or arrow-key adjustment takes effect without interpolation. Reduced motion applies the comparison immediately.

Change a control's border and surface on press without moving its hit area. Cancel an uncommitted adjustment when the window loses focus or the Studio deactivates it. Keep the last committed adjustment and split position.

## Components

- **Split viewer.** Show Original on the left and Edit on the right. Use one fitted photograph rectangle for both versions and clip the Original layer at the divider. Return from **Original** to the prior editing view with the same brightness and split position.
- **Histogram.** Overlay a dashed Original line and a solid, filled Edit curve. Share the luminance axis and logarithmic count scale. Keep both curves visible in **Original**.
- **Clipping readings.** A sample counts as clipped if any rounded RGB channel reaches 255. **Clip warning** uses the same rule and sample positions to mark the pixels in each version. Its amber bands are confined to pixels counted as clipped.
- **Brightness.** Place the slider before the exact entry so focus moves in the same order as the controls. Apply an exact entry with Enter. Discard it on Escape or when the field loses focus. Disable editing, including **Reset** and **Undo**, in **Original**. The selected source owns its committed brightness and reset history.
- **Browser.** Keep both thumbnails present when the selection changes. Identify the loaded source with a border on its thumbnail. Use the focus outline only for the focused control.

## Do's and Don'ts

Keep the photo registered as the seam moves. Keep the measurements readable without looking through the image. Do not substitute side-by-side images or a fixed crop for the shared photograph.
