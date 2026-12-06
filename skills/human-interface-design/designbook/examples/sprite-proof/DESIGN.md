---
version: alpha
name: Pixel Workbench
description: A pixel editor with a separate actual-size preview of the same sprite.
colors:
  text: '#26212a'
  secondary: '#514b55'
  edge: '#3e3545'
  menu: '#d4ccbe'
  control: '#e1ddd4'
  workspace: '#879ca7'
  panel: '#a5b1bc'
  preview-well: '#645865'
  field: '#f4f0e8'
  selection: '#626e81'
  primary: '#5c6b83'
  current-cel-text: '#fff7e6'
  focus: '#402e80'
  canvas-focus: '#ffeec2'
typography:
  workspace:
    fontFamily: system-ui
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.25
  zoom:
    fontSize: 11px
spacing:
  selection-stroke: 1px
  focus-stroke: 2px
rounded:
  zoom-control: 2px
components:
  preview:
    backgroundColor: '{colors.panel}'
    textColor: '{colors.text}'
  preview-well:
    backgroundColor: '{colors.preview-well}'
  current-cel:
    backgroundColor: '{colors.primary}'
    textColor: '{colors.current-cel-text}'
  zoom-selector:
    textColor: '{colors.text}'
    backgroundColor: '{colors.field}'
    typography: '{typography.zoom}'
    rounded: '{rounded.zoom-control}'
---

# Pixel Workbench

## Overview

[Sprite Proof](./index.html) lets a pixel artist edit one cel and judge the same sprite at actual size. [Aseprite's Preview window](https://aseprite.org/docs/preview-window/) informs the independent zoom and playback. Gray-blue and cream separate the work areas without competing with the sprite palette.

## Colors

Separate the checkerboard and sprite palette from the control colors. Keep cell selection a gray-blue fill and keyboard focus a violet outline. Use a pale focus outline on the pixel canvas where violet would be hard to see.

## Typography

Use 13 px system type for workspace labels and 11 px type for zoom and timeline metadata. Keep percentages on each zoom control to distinguish view scale from sprite dimensions. Do not render the interface labels with a pixel font.

## Layout

Give the editor the center and the timeline the bottom rail. Anchor the independent Preview to a lower corner of the editor. Keep its zoom and playback controls with the preview image. At compact widths and high zoom, the Preview can cover editable pixels. Keep its compact and close controls available so the artist can regain that area without changing the sprite.

## Elevation & Depth

Use a solid panel and dark well to mark the Preview as a view placed above the editor. The sprite and pixel grid remain flat. Do not use the preview panel's backdrop to change the artwork's palette.

## Shapes

Keep artwork edges square at integer zoom. Distinguish the selected cel, editor focus, and a pixel selection with separate cues. Use the pixel boundary as the edit grid, not the dimensions of the panel.

## Motion & Micro-interaction

Editor zoom and Preview zoom change independently. The sprite uses pixelated rendering rather than interpolating between scales. Stop the animated selection dashes under reduced motion and leave the selection outline visible. Preview playback stays a deliberate transport action.

## Components

- **Editor zoom.** In the 32 × 32 Lamp Courier fixture, 400% shows a 128 × 128 canvas and 800% shows a 256 × 256 canvas. Keep the edit frame and pixel coordinates when zoom changes.
- **Preview.** At 100%, show that raster at 32 × 32 CSS pixels. A pixel edit must appear in both views if they show the edited frame. Zooming must not change the pixel, frame, or edit history.

## Do's and Don'ts

- Keep the preview useful at 100% while the artist works at integer magnification.
- Do not smooth away single-pixel defects or couple Preview zoom to Editor zoom.
