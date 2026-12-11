---
version: alpha
name: Neutral Darkroom
description: A photo workspace that separates the adjustment surface from the photograph.
colors:
  workspace: '#202020'
  panel: '#2d2d2d'
  control: '#383838'
  rule: '#171717'
  text: '#d9d9d9'
  secondary: '#adadad'
  primary: '#eda94f'
  active-control: '#28231c'
  focus: '#98caff'
  label: '#ffffff'
typography:
  workspace:
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.3
  zoom:
    fontSize: 11px
spacing:
  tool-column: 272px
  divider-target: 40px
  divider-stroke: 1.5px
  tag-inset: 10px
  indicator-size: 38px
rounded:
  control: 3px
  comparison-tag: 6px
components:
  adjustment-panel:
    backgroundColor: '{colors.panel}'
    textColor: '{colors.text}'
    width: '{spacing.tool-column}'
  divider:
    width: '{spacing.divider-target}'
  zoom-select:
    backgroundColor: '{colors.control}'
    textColor: '{colors.secondary}'
    typography: '{typography.zoom}'
    rounded: '{rounded.control}'
  active-comparison:
    backgroundColor: '{colors.active-control}'
    textColor: '{colors.primary}'
    rounded: '{rounded.control}'
---

# Neutral Darkroom

Light mode uses silver panels and dark amber controls. Dark mode uses charcoal panels and bright amber controls. Keep the viewing mat, photographs, histogram and color samples identical so a change of appearance never looks like an edit.

## Variant comparison

Open the first variant in split view. Give the histogram a paired RGB probe: move across the image or focus the divider to compare the same pixel, not two nearby colors. Limit glass to the moving grip and its labels.

Keep the shared comparison plane, filmstrip and adjustment order. Check the divider by drag and arrow key at Fit and 100%, including the stacked 390 × 844 view. Neither the swatches nor the grip enter the export.

## Overview

[Light Table](./index.html) helps a photographer compare an adjusted variant with the same part of its original. [Capture One's Before/After tool](https://support.captureone.com/hc/en-us/articles/360008828758-Comparing-images-with-the-Before-After-feature) informs the workflow. Dark gray surrounds the photograph, while amber identifies the active controls.

## Colors

Use neutral gray around the viewer. Amber marks an active comparison or adjustment control outside the image. Blue marks keyboard focus. The white **Before** and **After** tags sit on local charcoal scrims. The scrims cover the labels only, so they do not alter the color of the photo under comparison.

## Typography

Use the system sans stack at 12 px for tools and image tags. Fit the percentage label and zoom choices in the same 11 px control without shifting the viewer. Keep Before and After written out rather than assigning the two sides colors.

## Layout

The browser identifies the variant. Use the tools to adjust it and the viewer to compare both renderings in one coordinate space. At 560 px and below, stack the tools and viewer. Keep both renderings in the same split view instead of putting Before and After in separate columns.

## Elevation & Depth

Use rules to separate the workspace panels. Overlay only the divider and its labels on the image. Do not add a tinted sheet, reflection, or perspective transform to either rendering.

## Shapes

Draw a 1.5 px white divider inside a 40 px horizontal hit area. Keep the 38 px handle centered on the divider. The handle's chevrons and the labels explain which control you can move without requiring an amber accent on the photo.

## Motion & Micro-interaction

Move the clipping boundary with the pointer or arrow keys without shifting either image. Keep the two renderings at the same position and scale when the photographer pans, zooms, or moves the divider. Keep the images aligned regardless of the system motion setting.

## Components

- **Split viewer.** Label the left side **Before** and the right side **After**. Keep both images the same size and position. Apply complementary clips to reveal the two versions.
- **Divider.** Expose the Before and After percentages as the slider's value text. At 100% zoom in the Blood Orange fixture, moving the divider from 50% to 52% Before must reveal more of the original without moving either image.

## Do's and Don'ts

- Keep source and adjusted variants registered while the viewer moves or resizes.
- Do not use independent image positioning as a substitute for one split view. Do not use a color effect to tell the user what changed in the photograph.
