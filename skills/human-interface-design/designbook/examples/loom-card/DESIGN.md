---
version: alpha
name: Array Lines
description: Visual specification for Loom Card Drafting & Annotation.
colors:
  primary: '#e1e7ee'
  model-space: '#191e27'
  chrome: '#1b2129'
  ribbon: '#2c3440'
  edge: '#45505d'
  rule: '#35414e'
  muted: '#b4bfcb'
  active: '#77b8e9'
  focus: '#f5ce76'
  motif-line: '#87d9ef'
  dimension-line: '#e2ca8c'
  source-block: '#c697e1'
  input: '#202733'
  input-ink: '#edf3f9'
  invalid-edge: '#f2a877'
  invalid-field: '#462f30'
  paper-background: '#888c90'
typography:
  chrome:
    fontFamily: 'Segoe UI, Arial, sans-serif'
    fontSize: 12px
    lineHeight: 1.35
  numeric-entry:
    fontFamily: 'Consolas, SFMono-Regular, monospace'
    fontSize: 11px
rounded:
  field: 0px
spacing:
  field-gap: 4px
  field-inline: 6px
  button-inline: 7px
components:
  array-field:
    backgroundColor: '{colors.input}'
    textColor: '{colors.input-ink}'
    rounded: '{rounded.field}'
    typography: '{typography.numeric-entry}'
    width: 58px
  array-ribbon:
    backgroundColor: '{colors.ribbon}'
    textColor: '{colors.primary}'
---

## Overview

In [Loom Card](experience/index.html), a drafter edits a rectangular motif array and checks the revised drawing in Model and on a paper layout. [Autodesk AutoCAD Drafting & Annotation](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-DidYouKnow/files/GUID-11F6539E-DFA2-4DC9-8146-50C95799675C.htm) is the workflow reference. This study uses local drawing files. It does not read or write DWG.

## Recent drawings

Show each drawing’s geometry in Recent. Use the current drawing when open and the saved drawing after close. A drafter can distinguish the repeat from the notes before opening either file.

`shell.js` retains the Start commands and file tabs. `drafting.js` draws the same layer colors and dimensions in Recent and Model. Keep the model grid quieter than the strokes and place the coordinate axes clear of the repeat. At 390 px, stack the drawings and keep each preview a single keyboard or pointer target.

## Colors

Light uses a satin silver ribbon and dark lettering. Dark uses graphite and pale lettering. Keep the drawing field and Recent thumbnails dark in both appearances so layer colors match. The paper layout stays white. Use dark ochre for focus on silver and gold on dark surfaces.

Keep Model space darker than the ribbon. Use blue for the array and its selection accents. Mark keyboard focus with a separate 2 px outline. Keep neutral grid lines dimmer than the motif. Use gold for construction dimensions and violet for the source block.

## Typography

Use the UI face in menus and tool groups. Right-align the monospaced entries and totals in the Array ribbon. Keep `mm` beside the pitch and span so both Properties and the ribbon distinguish lengths from counts.

## Layout

Keep Model space between the ribbon and the command line. Put Properties to the right on wide screens and below the model on compact screens. At 390 px, the 58 × 19 px column field sits in a horizontally scrolling ribbon. Keep the selected array and its editor in the same drawing view.

## Elevation & Depth

Use flat panels in the drafting area. Show the geometry with a grid and two-dimensional linework. Use the sheet and its viewport to distinguish the paper layout from Model. Do not add perspective or shadow to the motif.

## Shapes

Use square numeric fields and align the Rows and Columns groups. Distinguish the outline of the picked motif from the boundary of the whole array. Blank space between strokes is not a pick target.

## Motion & Micro-interaction

Pan and zoom change the view, not the model. A count edit adds or removes repeats without recentering. Undo restores the previous arrangement without moving the camera.

## Components

**Rectangular array.** In Meridian Specimen, changing Columns from 5 to 4 reduces the array from 20 to 16 items in both the model and Properties. The column span drops from 208 to 156 mm, while the 52 mm pitch stays fixed. With five columns, changing pitch from 52 to 60 mm moves the repeats and changes the span from 208 to 240 mm. Show the same pitch in the model, sheet, plot preview, and exported drawing. Pitch measures the distance between corresponding points, not the gap between motif edges.

## Do's and Don'ts

- Keep the source block separate from the edited repeat and its array-wide controls.
- Use geometry and consistent units to explain the result of an edit.
- Do not replace repeated strokes or the picked item with a decorative fill.
- Do not show a stale registration dimension after a pitch edit.
