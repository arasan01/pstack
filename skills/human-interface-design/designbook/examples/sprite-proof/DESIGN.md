---
version: alpha
name: Sprite proof
description: Compare the same pickup at play scale and inspect registered pixels across two game scenes.
colors:
  primary: '#923345'
  focus: '#354EB1'
  shell: '#E8E8E6'
  surface: '#FAFAF8'
  well: '#424543'
  divider: '#BBBDB9'
  frame: '#858984'
  text: '#292C2A'
  muted: '#555A56'
  warning: '#774718'
  trial: '#874337'
  outline: '#FFF5DA'
typography:
  interface:
    fontFamily: system-ui, sans-serif
    fontSize: 13px
    lineHeight: 1.3
  heading:
    fontFamily: system-ui, sans-serif
    fontSize: 14px
    fontWeight: 650
  readout:
    fontFamily: ui-monospace, monospace
    fontSize: 11px
    lineHeight: 1.2
spacing:
  control-height: 30px
  site-height-compact: 26px
  point-target: 44px
  pair-gap: 12px
  pair-gap-compact: 6px
  sample-width: 48px
  sample-height: 24px
  well-pad: 12px
  well-pad-compact: 7px
  focus-width: 3px
rounded:
  control: 4px
  raster: 0px
components:
  toolbar:
    backgroundColor: '{colors.shell}'
    textColor: '{colors.text}'
    typography: '{typography.heading}'
  edit-ribbon:
    backgroundColor: '{colors.surface}'
    typography: '{typography.interface}'
  adjustment-control:
    rounded: '{rounded.control}'
    height: '{spacing.control-height}'
  adjustment-frame:
    backgroundColor: '{colors.frame}'
  section-divider:
    backgroundColor: '{colors.divider}'
  inspection-well:
    backgroundColor: '{colors.well}'
    rounded: '{rounded.raster}'
  native-sample:
    width: '{spacing.sample-width}'
    height: '{spacing.sample-height}'
  coordinates:
    typography: '{typography.readout}'
  source-rule:
    backgroundColor: '{colors.primary}'
  focus-and-probe:
    backgroundColor: '{colors.focus}'
  saved-state:
    textColor: '{colors.muted}'
  trial-state:
    textColor: '{colors.trial}'
  contrast-warning:
    textColor: '{colors.warning}'
  outline-pixel:
    backgroundColor: '{colors.outline}'
---

# Sprite proof

## Overview

In [Sprite Proof](../index.html#app=sprite-proof), a pixel artist checks whether the same pickup reads against Cavern and Sand. The two game scenes show its surroundings. The samples show whether the silhouette reads at native size. Two enlarged crops show the same pixel position relative to each scene's selected site.

The live preview and separate confirmation follow [Aseprite's outline operation](https://aseprite.org/docs/fx/#outline). Undo restores pixels, as in its [history example](https://aseprite.org/docs/undo-history/). The distinction between Fit and 1× follows the [Pixelorama canvas controls](https://pixelorama.org/user_manual/user_interface/canvas/#zoom). The registered two-scene comparison is specific to Sprite Proof.

## Colors

Keep the controls on an opaque, light gray surface and the scroll wells dark. The active source uses a burgundy rule and a leading triangle. Focus uses indigo. Amber warnings pair a triangle with text. A dashed edge and the word **Trial** distinguish a draft without depending on color.

Both scenes use the same pale `#FFF5DA` outline. Report a contrast failure instead of substituting a different outline color for one scene.

## Typography

Use 13 px system sans for controls and 14 px semibold for headings. Use 11 px monospace for coordinates, source captions, and edit status. At 580 px and below, use 12 px section headings and show site names in the top row of each column rather than repeating them above the wells. Keep the source names available to assistive technology.

## Layout

Keep Cavern on the left and Sand on the right at every scale. Place each 48 × 24 px native sample directly under its 144 × 84 px scene. Put the edit ribbon between the game proof and the registered crops. Both crops remain visible. Use a 12 px column gap, reduced to 6 px at 580 px and below.

Studio uses the host window title. The app starts at **Game proof**. Standalone retains its navigation header. Allow the window document to scroll vertically if less than 80 px remains below the registered-pixel toolbar. Confine magnified horizontal and vertical panning to the two wells. Their scroll positions follow one another.

## Elevation & Depth

Use a shallow inset shadow on the inspection wells to distinguish the scroll area from the editor. Keep the game images, samples, and magnified crops opaque and flat. No light or material effect changes their pixel values.

## Shapes

Use square rasters and 4 px control corners. Toolbar controls are 30 px high. Compact edit controls are 28 px high, and compact site menus are 26 px high. Each scene point has a 44 × 44 px target. Draw its visible marker around the inspected neighborhood rather than filling the target.

## Motion & Micro-interaction

A fill or outline trial updates both game images and all four crops immediately. **Apply** creates one edit. **Cancel** or Escape restores the last confirmed image without adding an Undo entry. **Undo** affects only the selected pickup. Disable pickup changes during a trial until the artist applies or cancels it.

Hover and an unfinished press preview the shared position. A completed press or an arrow key keeps that position. On resize or loss of window activation, discard unfinished input and preserve the kept position and edit state. Move the outer ticks without easing. The 100 ms button shadow transition is absent with reduced motion. Never animate the artwork to communicate a state change.

Drag a finger on a crop that overflows its well to pan both wells. A short tap keeps the indicated cell. A pan or canceled touch preserves the previous reading and does not add an edit. When the crop fits, drag a finger to inspect its cells.

## Voice & Content Strategy

Use the game and site names, **Fill**, **1 px outline**, **Apply**, **Cancel**, and **Undo**. Ordinary and provisional results are **Saved** and **Trial**. Place contrast warnings beside the affected native sample. **Native 1×** means one CSS pixel per game pixel. **Fit** reports its actual integer multiplier even if it is 1×.

## Components

- **Game proof.** A native site selector and a point on the image choose each column's sample. A site or zoom change does not add an edit.
- **Native sample.** Copy 48 × 24 pixels at integer coordinates from the composed game scene. The native sample button sets the active source without hiding the other proof.
- **Registered wells.** Copy 13 × 12 pixels from each composed scene, with the site origin at crop column 6 and row 6. The readout shows a shared site-relative offset and the corresponding scene coordinates and colors. The outer marks project only the visible portion of the selected cell and disappear if it is outside a well. Keep the marks when **Grid** is off.

## Do's and Don'ts

Compare pixels from the game images. Do not replace a game background with a flat swatch or change the outline per site. Do not resize the native samples to fill their columns. Keep warnings, focus, grid, and registration marks separate from the canvas data.
