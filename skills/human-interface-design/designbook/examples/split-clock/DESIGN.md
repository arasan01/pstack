---
version: alpha
name: Split Clock
description: A wall ledger that compares each 50 m split and cumulative touch with an even plan.
colors:
  primary: "#1C6370"
  canvas: "#FCFAF4"
  ink: "#193746"
  muted: "#4C6167"
  rule: "#C6CECA"
  zero: "#657B7C"
  selected: "#E2EEEC"
  wash: "#EFF2EB"
  control-edge: "#7C8D8C"
  error: "#8D392D"
typography:
  body:
    fontFamily: system-ui
    fontSize: 14px
    fontWeight: 400
  primary-value:
    fontFamily: ui-monospace
    fontSize: 14px
    fontWeight: 700
  secondary-value:
    fontFamily: ui-monospace
    fontSize: 12px
    fontWeight: 500
  axis-label:
    fontFamily: system-ui
    fontSize: 10px
    fontWeight: 400
spacing:
  workspace-max: 780px
  target-height: 44px
  distance-min: 38px
  times-min: 54px
  signed-min: 48px
  split-weight: 5px
  stem-weight: 1px
  point-size: 9px
  thumb-size: 18px
rounded:
  control: 3px
components:
  wall-row:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    height: "{spacing.target-height}"
  selected-wall:
    backgroundColor: "{colors.selected}"
    textColor: "{colors.ink}"
  split-value:
    textColor: "{colors.ink}"
    typography: "{typography.primary-value}"
  touch-value:
    textColor: "{colors.muted}"
    typography: "{typography.secondary-value}"
  split-bar:
    backgroundColor: "{colors.primary}"
    height: "{spacing.split-weight}"
  cumulative-stem:
    backgroundColor: "{colors.ink}"
    height: "{spacing.stem-weight}"
  cumulative-point:
    backgroundColor: "{colors.canvas}"
    width: "{spacing.point-size}"
    height: "{spacing.point-size}"
  zero-line:
    backgroundColor: "{colors.zero}"
    width: "{spacing.stem-weight}"
  axis-label:
    textColor: "{colors.muted}"
    typography: "{typography.axis-label}"
  exact-field:
    textColor: "{colors.ink}"
    height: "{spacing.target-height}"
    rounded: "{rounded.control}"
  pace-thumb:
    backgroundColor: "{colors.canvas}"
    width: "{spacing.thumb-size}"
    height: "{spacing.thumb-size}"
---

# Split Clock

## Overview

The [Split Clock study](../index.html#app=split-clock) lets a swim coach see where a swimmer gained or lost time against an even plan. The official finish is the final recorded touch. Only the plan is editable.

## Colors

Use dark ink on warm paper. Use teal for the split bar, the pace control, and the selection rule. The outline and separate vertical lanes distinguish the total and split without color. Draw the shared zero line darker than the other rules. Use clay for field errors.

## Typography

Keep the serif race title in standalone view. Set the primary row numbers in 14 px monospace and the subordinate numbers in 12 px. Use 10 px sans-serif on the scale and spell out the meaning of the signs.

## Layout

Put the race picker and official finish above the ledger. Start each row with the distance, measured split, and touch. Give the distance column one shared meter unit in its heading. Put both plotted differences on the same scale, with signed values at the trailing edge.

Keep the selected length's average speed and both cumulative margins under the ledger. Place the plan editor directly below. Fit the record header, all four wall rows, and the editor in a 320 × 360 Studio window at the default text size. For shorter windows, let the document scroll without fixing controls over the rows.

## Elevation & Depth

Keep the ledger flat. Mark the selected wall with a tinted row and a leading rule. Use a separate inset outline for keyboard focus.

## Shapes

Use a thick split bar with a cap at zero and a thin cumulative stem with a hollow circle. Draw the marks on separate horizontal tracks within each row. Align the tracks to the same fixed scale from −4 to +4 seconds. Negative means ahead. Positive means behind. An outward chevron marks overflow. Read the signed value at the end of the row.

## Motion & Micro-interaction

Move the marks with the rail during a drag. Release applies one pace change. Escape or a canceled capture restores the applied pace. Studio cancels a held drag when its window goes inactive or hidden, without discarding typed text. For discrete changes, move the endpoints over 160 ms from their current positions. With reduced motion, update them immediately.

## Voice & Content Strategy

Use **Even plan** for the hypothetical pace. Keep **Official finish** separate from **Plan finish**. In the selected length readout, label speed **Avg.** and announce it as average speed for that length. Keep the speed value and its m/s unit on the same line. The value is measured distance divided by recorded split time, not an in-race speed reading.

## Components

Make each wall row, race picker, and pace control at least 44 px tall. The row button names the wall and both measured times and differences. Selecting a row changes the inspected length, not the plan.

The exact field accepts 27.0 to 35.0 seconds per 50 m in tenths. While a draft is pending, replace the plan caption with **Enter to apply**. Escape discards the text. Unsubmitted text does not change the comparison. Show the applied pace beside the plan finish, or the preview pace while dragging. Undo and Reset affect only the plan. Reset returns it to 30.0 seconds.

## Do's and Don'ts

Keep every wall's recorded times and signed differences on the same row. Never rescale to fit an outlier. Never mix an unsubmitted value or a second race into the active plan comparison.
