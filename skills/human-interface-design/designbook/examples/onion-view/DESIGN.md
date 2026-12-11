---
version: alpha
name: Exposure Rail
description: An animation workspace that distinguishes a held frame from a different drawing.
colors:
  workspace: '#3b3b3b'
  chrome: '#424242'
  rail: '#373737'
  edge: '#282828'
  rule: '#595959'
  text: '#e3e3e3'
  current-frame: '#494949'
  primary: '#345962'
  focus: '#8ad6e6'
  earlier: '#e6676f'
  later: '#84c576'
  earlier-label: '#ffb6b9'
  later-label: '#bcf4ab'
typography:
  workspace:
    fontFamily: system-ui
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.35
spacing:
  timing-row: 24px
  timing-cell: 32px
  source-marker: 8px
  source-gap: 4px
rounded:
  control: 2px
components:
  frame-header-current:
    backgroundColor: '{colors.current-frame}'
    typography: '{typography.workspace}'
  timing-cell:
    width: '{spacing.timing-cell}'
    height: '{spacing.timing-row}'
  current-exposure:
    backgroundColor: '{colors.primary}'
    textColor: '#ffffff'
  onion-mode:
    typography: '{typography.workspace}'
    rounded: '{rounded.control}'
  earlier-extent:
    textColor: '{colors.earlier-label}'
  later-extent:
    textColor: '{colors.later-label}'
---

# Exposure Rail

Light mode sets the tools and timeline in silver with dark teal accents. Dark mode uses graphite and bright cyan. Keep the drawing, onion skins and paper Xsheet unchanged so the same marks guide frame comparisons in either mode.

## Overview

[Onion View](./index.html) pairs the drawing stage with its exposure timing. [Toon Boom Harmony's frames and drawings modes](https://docs.toonboom.com/help/harmony-27/advanced/paperless-animation/select-drawings-by-frames-or-drawings-onion-skin.html) inform how the operator chooses neighboring drawings. Keep the tools neutral so cyan can mark focus and red and green can mark neighboring drawings.

## Colors

Reserve red and green for the default earlier and later ghosts. Use cyan for focus and active view rules. Do not use either ghost color for the current drawing. Pair the colored swatches with **Previous** and **Next** plus the frame and drawing identifiers.

## Typography

Use 12 px system text for workspace controls and the timing grid. Use tabular digits in the ghost source readout so the columns stay stable when the operator changes mode or frame.

## Layout

Keep the stage, editable exposure grid and source labels. Show the neighboring exposures at a common scale on a contact sheet. Include the peg position in Camera view. At 480 px keep the two sides together. Switching modes by keyboard or pointer should change the sheet without moving frame 6.

Keep the Camera or Drawing view above the timing area and place onion controls in the property dock. **Timeline** and **Xsheet** show the same exposure at the selected frame. At 700 px and below, keep the stage and timing grid usable as separate regions. The timing grid can scroll without changing the selected drawing.

## Elevation & Depth

Show ghosts as transparent overlays of other drawings. Do not present them as shadows or editable layers. Keep the timing controls opaque and give the active drawing its own selection outline.

## Shapes

Use square timing cells and a ruled current-frame marker. Pair the earlier and later extent marks with opposite inline edges. Use small circular swatches in the source readout. Keep the shape and labels intact when the ghost colors change.

## Motion & Micro-interaction

Update the ghosts as soon as the frame, extent, or mode changes. Do not crossfade the reference drawings. At frame 6, **By Frames** shows frame 5 and frame 7, both A3. **By Drawings** instead shows frame 4 / A2 and frame 8 / A4. The active frame remains 6.

## Components

- **Current frame.** Mark the ruler column and the related exposure cell. Keep the frame indicator separate from the drawing identifier and keyframe marks.
- **Onion Skin mode.** Name both modes and keep the source readout beside the mode. Show the actual neighbors. If a neighboring frame holds the same drawing, show that drawing in the readout.

## Do's and Don'ts

- Show earlier and later separately, including when one side has no source.
- Do not treat switching onion modes as a scrub, a drawing edit, or a reason to move keyboard focus into the stage.
