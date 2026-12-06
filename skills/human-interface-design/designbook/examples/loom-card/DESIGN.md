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

## Colors

Keep Model space darker than the ribbon. Use blue for the array and its selection accents. Mark keyboard focus with a separate 2 px gold outline. Keep neutral grid lines dimmer than the motif, construction dimensions gold, and the source block violet.

## Typography

Use the UI face in menus and tool groups. Right-align the monospaced entries and totals in the Array ribbon. Keep `mm` beside the pitch and span. Preserve the distinction between a count and a length in both Properties and the ribbon.

## Layout

Keep Model space between the ribbon and the command line. Put Properties to the right on wide screens and below the model on compact screens. At 390 px, the 58 × 19 px column field sits in a horizontally scrolling ribbon. Keep the selected array and its editor in the same drawing view.

## Elevation & Depth

Use flat panels in the drafting area. The grid and two-dimensional linework show the geometry. Separate Model from the paper layout through the sheet and its viewport, not by adding perspective or shadow to the motif.

## Shapes

Use square numeric fields and align the Rows and Columns groups. Keep the outline of the picked motif distinct from the whole array envelope. Blank space between strokes is not a pick target.

## Motion & Micro-interaction

Pan and zoom change the view, not the model. A count edit adds or removes repeats without recentering. Undo restores the previous arrangement without moving the camera.

## Components

**Rectangular array.** Changing Columns from 5 to 4 in Meridian Specimen changes the model and Properties from 20 to 16 items. Column span drops from 208 to 156 mm, while the 52 mm pitch stays fixed. Changing pitch from 52 to 60 mm moves the repeats and changes the five-column span from 208 to 240 mm. Show the same pitch in the model, sheet, plot preview, and exported drawing. Pitch measures corresponding points, not the gap between motif edges.

## Do's and Don'ts

- Keep the source block separate from the edited repeat and its array-wide controls.
- Use geometry and consistent units to explain the result of an edit.
- Do not replace repeated strokes or the picked item with a decorative fill.
- Do not show a stale registration dimension after a pitch edit.
