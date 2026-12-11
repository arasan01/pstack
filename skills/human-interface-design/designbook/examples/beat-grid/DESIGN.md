---
version: alpha
name: Indigo Step Grid
description: An opaque arrangement and step editor for Beat Grid.
colors:
  primary: "#0879BC"
  text: "#EEEEF0"
  editor: "#212123"
  row-head: "#363638"
  selected-row: "#4A4A4D"
  focus: "#8BC5FF"
  step-selection: "#E9C975"
  draft: "#FFE6A6"
  playhead: "#F8F8FA"
  preview-active: "#177B45"
typography:
  grid:
    fontFamily: '-apple-system, BlinkMacSystemFont, system-ui, sans-serif'
    fontSize: 11px
    lineHeight: 1.2
  value:
    fontSize: 10px
    fontWeight: 600
rounded:
  step: 3px
spacing:
  row-header: 260px
  row-header-compact: 157px
  row-track: 42px
  row-track-compact: 35px
components:
  step-cell:
    textColor: "{colors.text}"
    rounded: "{rounded.step}"
    typography: "{typography.grid}"
  row-header:
    backgroundColor: "{colors.row-head}"
    width: "{spacing.row-header}"
  velocity-value:
    typography: "{typography.value}"
---

# Beat Grid

## Overview

A producer works on the arrangement above and edits the selected pattern below. Use a neutral, opaque background for the pattern so the producer can follow one instrument and one time column during preview. [Open the working study](experience/index.html).

Keep the frame neutral so blue controls and instrument colors can carry state without competing with the arrangement. [Logic Pro Step Sequencer](https://support.apple.com/en-us/102117) informs the kit rows, parameter subrows, and local Preview control, which sits apart from project playback.

Group pads in fours under the beat ruler. In On/Off mode, show the relative strength of programmed hits without requiring a mode switch. Open the arrangement with its pattern editor available.

Keep the sticky instrument column, page overview, independent project and pattern clocks, and direct parameter editing. An inactive step with a stored velocity must remain visibly silent.

## Colors

Light uses satin silver controls and graphite lettering. Dark uses charcoal controls and pale lettering. Keep the step pads, transport display and meter wells dark in both appearances so the same hit, clock and peak remain easy to follow. Preserve instrument colors across the arrangement and step rows.

Use blue in the project chrome and light blue for keyboard focus in the step editor. Keep the selected row neutral and mark the selected step with an amber inset. Use a dashed pale amber inset for an unfinished edit. Use instrument color for the programmed note and white for the playhead edge. The Preview Pattern button turns green while preview runs. Use a different color for keyboard focus and do not use green to mark an edit.

## Typography

Use compact system type in the sequencer. Set exact step values in 10 px tabular figures. Keep the instrument and parameter names beside the row, so a number such as `108` does not have to identify its own target.

## Layout

Keep the project transport above the arrangement and Preview Pattern in the lower editor toolbar. Align each value row or subrow with the parent steps. At compact widths, reduce the sticky row header from 260 px to 157 px. At 390 px, the observed velocity cells were about 27–29 × 30 px. Scroll the step grid sideways rather than squeezing the note values further.

## Elevation & Depth

Keep the ruler and cells flat. Reserve layered panels for controls that actually open over the work, such as the pattern browser. Keep row headers opaque while the grid scrolls behind them.

## Shapes

An active value cell has a vertical fill. An off step can still show a stored value, but its background and fill stay subdued. Keep the downbeat gap, the amber selection inset, the dashed draft inset, and the white playhead edge distinct.

## Motion & Micro-interaction

Advance the playhead outline on the clock, without tweening the cell. Change the height of a velocity fill with the edit. Do not slide the cell to follow the pointer. With reduced motion, keep the clock position and edit response legible without adding animation.

## Voice & Content Strategy

Name the two actions **Preview Pattern** and **Play project**. A velocity cell names the instrument, parameter, step, and value. Include **step off** where an off step stores a value.

## Components

- **Step editor.** Put On/Off and Velocity / Value in the editor. Keep a velocity adjustment on the same instrument and step, without changing its gate or the project transport.
- **Precision editor.** Keep each edit tied to its pattern. If the producer switches patterns before finishing an edit, do not apply the unfinished value to the new pattern.
- **Pattern preview.** Show that the pattern is running on the local control and in the grid. Leave project Play unpressed when only the pattern runs.

## Do's and Don'ts

Keep the active edit readable under the playhead. Do not style a playhead position as a fired note or a stored velocity as an active hit. Do not use the old gallery study's velocity bars or teal palette as tokens for this workspace.
