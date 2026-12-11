---
version: alpha
name: Worksheet Graphite
description: A ruled workbook with distinct cues for the active cell, its formula, and its precedents.
colors:
  primary: "#107c41"
  primary-dark: "#0b6332"
  paper: "#ffffff"
  ink: "#242424"
  chrome: "#e9edef"
  ribbon: "#fcfdfd"
  formula-band: "#f4f5f5"
  formula-rule: "#aeb8b7"
  axis: "#f2f3f3"
  axis-rule: "#d5d9d9"
  grid-rule: "#e3e5e5"
  active-axis: "#d9e9dd"
  active-axis-ink: "#145631"
  trace: "#155fba"
  trace-error: "#b32424"
  trace-other-sheet: "#333333"
  focus: "#205ba3"
  grid-focus: "#132e22"
  editor-focus: "#14713e"
  validation: "#fff3eb"
  validation-ink: "#842820"
typography:
  chrome:
    fontFamily: Segoe UI, Arial, sans-serif
    fontSize: 13px
    lineHeight: 1.35
  address-axis:
    fontFamily: Aptos, Segoe UI, Arial, sans-serif
    fontSize: 11px
    fontWeight: 400
  worksheet-value:
    fontFamily: Aptos, Segoe UI, Arial, sans-serif
    fontSize: 13px
    lineHeight: 1.12
  formula:
    fontFamily: Aptos, Segoe UI, Arial, sans-serif
    fontSize: 13px
    lineHeight: 18px
  ribbon-group:
    fontSize: 11px
  analysis-title:
    fontSize: 16px
    fontWeight: 650
rounded:
  formula-field: 2px
  command: 3px
  menu: 4px
  analysis-dialog: 5px
spacing:
  formula-gap: 4px
  cell-inset: 6px
  ribbon-group-inset: 7px
components:
  formula-field:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.formula-field}"
    typography: "{typography.formula}"
  workbook-chrome:
    backgroundColor: "{colors.chrome}"
  ribbon:
    backgroundColor: "{colors.ribbon}"
  share-button:
    backgroundColor: "{colors.primary-dark}"
    textColor: "{colors.paper}"
  formula-band:
    backgroundColor: "{colors.formula-band}"
  grid:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.worksheet-value}"
  worksheet-axis:
    backgroundColor: "{colors.axis}"
    typography: "{typography.address-axis}"
  active-axis:
    backgroundColor: "{colors.active-axis}"
    textColor: "{colors.active-axis-ink}"
  validation-message:
    backgroundColor: "{colors.validation}"
    textColor: "{colors.validation-ink}"
---

# Cell Book

## Overview

Worksheet Graphite describes the [Cell Book example](experience/index.html) in Interface Studio.

Use a pale ribbon and axes around the white worksheet. Keep trace arrows on the grid so users can follow them back to the source cell. Keep the workbook title and sheet tab distinct from the Name Box and Formula Bar so users can tell where they are working and which cell they selected.

## Formula tracing

List the saved sheet names under each recent file so the estimate is distinguishable from the new template. Route audit arrows through the unprinted margins of numbers. Keep File → Home, the editable grid, the formula and green selection. Open `experience/index.html` and trace D10 by keyboard or pointer; at 320px retain a route to off-screen inputs.

## Colors
+
+Light mode uses a white grid. Dark mode uses a graphite grid with a brighter green selection edge. Keep workbook fills, chart colors, and print previews independent of the interface so switching modes never reformats a document.

`@experience/base.css` defines the chrome, ribbon, and 2px keyboard focus outline with a −2px offset. In `@experience/sheet.css`, `.ws-grid .ws-coordinate-selected` combines green fill, a bold label, and an inset rule. A focused active cell has an additional 1px dashed outline with a −4px offset. A focused formula editor uses its own 1px outline. Keyboard focus, cell selection, and cell edit must not rely on the same cue.

`drawTrace()` in `@experience/sheet.js` uses blue for a same-sheet dependency, red if the formula produces an error, and dark gray if an endpoint is on another sheet. The forced-colors rules use system colors for strokes and selection. Source dots, arrowheads, and dashed links with a small worksheet marker distinguish direction and off-screen endpoints even when colors coincide.

## Typography

Use the 13px Segoe UI stack for chrome and the 13px Aptos stack for default worksheet values. A cell format may change size, weight, and alignment. The worksheet uses tabular figures; the formula remains readable as an expression in the 13px Formula Bar. Column and row names use 11px text. A ribbon group caption also uses 11px but sits below the controls, not inside the grid.

## Layout

At wide widths, keep the title bar, ribbon, Name Box, Formula Bar, grid, and sheet tabs in that order. The 34px minimum formula band starts with a 92px address column. The worksheet scroll container keeps its axis row and column sticky. Keep the Formula Auditing commands above the result they describe.

At 650px or less, narrow the chrome and overlay the task pane on the worksheet so the pane does not reduce the grid width. At 960px or less, let the ribbon scroll horizontally and show a sticky command jump. At worksheet widths up to 599px, use a 70px address column and a formula band at least 40px high. At 380px or less, give the formula the full second row. Trace Links lists each address with its formatted value, including off-screen inputs.

When a resize would hide the selected cell, the grid scrolls that cell back into view if it was visible before the resize. The selection and formula do not change.

## Elevation & Depth

Use thin rules to separate ribbon, paper, and fixed axes. Keep `.ws-trace` above the grid and exclude the overlay from pointer hit testing. Command popups use `0 4px 15px #24343d28`. The analysis dialog in `@experience/workareas.css` uses `0 10px 32px #243b353b` over a `#243a3425` scrim. Neither shadow describes a formula state.

## Shapes

The active cell has a rectangular 2px green edge and a 7px square fill handle. An ordinary trace has a 1.5px stroke, a 2.7px-radius source dot, and a 7px arrowhead at its destination. Formula fields have 2px corners and ribbon controls have 3px corners.

## Motion & Micro-interaction

Trace and clear replace the overlay without a CSS transition or keyframe animation in the experience styles. Scrolling redraws the arrow geometry from visible cell positions; it does not change the dependency graph. There is no local reduced-motion override for tracing because the trace does not animate.

## Components

**Formula bar, grid, and trace.** On **Workshop Estimate → Estimate**, `D10` displays `$1,982.50` and the Formula Bar shows `=ROUND(SUM(B9,C8),2)`. `B9` and `C8` feed the total. `D9` has the same amount but is not a direct precedent. The fixture shows two direct arrows. Expanding the trace shows eight arrows. Removing one level leaves two, and clearing the trace leaves none. Clearing arrows leaves the amount and active cell unchanged.

When **Remove Arrows** clears the last trace, that command becomes unavailable and keyboard focus returns to **Trace Precedents**. The selection and formula survive.

**Draft and validation.** A user can switch to a narrower view with an uncommitted edit in `C7` and keep the draft without updating the total. Enter commits the edit. `.ws-formula:focus`, `.ws-cell-editor:focus`, and `.ws-inline-error` keep the focused input and validation text separate from the blue trace. Tables, charts, and pivots use their own task panes and dialogs without replacing the grid selection.

`writePivotOutput` in `@experience/workareas.js` measures generated headings such as **Sum of Amount** and **Grand Total** and widens their columns.

## Do's and Don'ts

- Keep the active address and its formula visible during tracing. Clear the arrow layer without clearing the selection or committing a workbook edit.
- Keep a previously visible selected cell in view during resize. When the last arrow is removed, leave keyboard focus on an enabled auditing command.
