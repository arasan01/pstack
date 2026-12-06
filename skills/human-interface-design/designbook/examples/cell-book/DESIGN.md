---
version: alpha
name: Cell Book
description: A materials worksheet with separate cell selection, in-cell drafts, and on-grid formula tracing.
colors:
  primary: "#1E5FC7"
  on-primary: "#FFFFFF"
  canvas: "#EEEEEE"
  worksheet: "#FFFFFF"
  ink: "#0D0D0D"
  muted: "#595959"
  coordinates: "#F5F5F5"
  grid-rule: "#E2E2E2"
  row-rule: "#F0F0F0"
  frame-rule: "#C5C5C5"
  package-row: "#EDEDED"
  selection: "#EDF4FF"
  selection-rule: "#1F69E0"
  focus: "#0A306C"
  forecast-ink: "#805110"
  forecast-fill: "#FFF2DA"
  trace: "#F2F5FA"
  trace-rule: "#49668E"
  error: "#9B2925"
  apply-emphasis: "#D8E7FC"
  undo-emphasis: "#F5E7CD"
  ruler-guide: "#72958B"
  ruler-face: "#E5F2ED"
  sheet-ink: "#536662"
typography:
  title:
    fontFamily: system-ui, sans-serif
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1.14
  title-narrow:
    fontFamily: system-ui, sans-serif
    fontSize: 16px
    fontWeight: 600
    lineHeight: 1.14
  metadata:
    fontFamily: system-ui, sans-serif
    fontSize: 12px
    fontWeight: 400
  body:
    fontFamily: system-ui, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.4
  coordinate:
    fontFamily: ui-monospace, SFMono-Regular, Consolas, monospace
    fontSize: 12px
    fontWeight: 400
  active-address:
    fontFamily: ui-monospace, SFMono-Regular, Consolas, monospace
    fontSize: 12px
    fontWeight: 600
  formula:
    fontFamily: ui-monospace, SFMono-Regular, Consolas, monospace
    fontSize: 12px
    fontWeight: 400
  quantity:
    fontFamily: system-ui, sans-serif
    fontSize: 14px
    fontWeight: 600
  draft-quantity:
    fontFamily: ui-monospace, SFMono-Regular, Consolas, monospace
    fontSize: 16px
    fontWeight: 600
  committed-amount:
    fontFamily: system-ui, sans-serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 18px
  forecast-comparison:
    fontFamily: system-ui, sans-serif
    fontSize: 11px
    fontWeight: 600
    lineHeight: 14px
  sheet-total:
    fontFamily: system-ui, sans-serif
    fontSize: 16px
    fontWeight: 600
    lineHeight: 18px
  sheet-total-narrow:
    fontFamily: system-ui, sans-serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 18px
  command:
    fontFamily: system-ui, sans-serif
    fontSize: 12px
    fontWeight: 600
spacing:
  worksheet-limit: 1120px
  row-index: 39px
  row-index-narrow: 24px
  coordinate-row: 24px
  column-heading: 27px
  coordinate-row-narrow: 20px
  column-heading-narrow: 22px
  address-width: 60px
  address-width-narrow: 36px
  address-height: 28px
  compact-cell: 42px
  coarse-cell: 48px
  narrow-cell: 45px
  quantity-column-narrow: 57px
  unit-price-column-narrow: 65px
  amount-column-narrow: 100px
  row-index-tight: 20px
  quantity-column-tight: 50px
  unit-price-column-tight: 58px
  amount-column-tight: 94px
  window-floor: 360px
  document-scroll-floor: 300px
  sheet-total: 46px
  quantity-field-narrow: 44px
  command: 30px
  command-touch: 44px
  numeric-inset: 13px
  numeric-inset-narrow: 6px
  numeric-inset-tight: 4px
  amount-top: 6px
  selection-stroke: 2px
rounded:
  cell: 0px
  address: 2px
  control: 3px
components:
  canvas:
    backgroundColor: "{colors.canvas}"
  document-title:
    textColor: "{colors.ink}"
    typography: "{typography.title}"
  document-title-narrow:
    textColor: "{colors.ink}"
    typography: "{typography.title-narrow}"
  worksheet:
    backgroundColor: "{colors.worksheet}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.cell}"
  coordinate-ruler:
    backgroundColor: "{colors.coordinates}"
    textColor: "{colors.muted}"
    typography: "{typography.coordinate}"
    height: "{spacing.coordinate-row}"
  active-cell-address:
    backgroundColor: "{colors.worksheet}"
    textColor: "{colors.focus}"
    typography: "{typography.active-address}"
    rounded: "{rounded.address}"
    width: "{spacing.address-width}"
    height: "{spacing.address-height}"
  active-cell-address-narrow:
    backgroundColor: "{colors.worksheet}"
    textColor: "{colors.focus}"
    typography: "{typography.active-address}"
    rounded: "{rounded.address}"
    width: "{spacing.address-width-narrow}"
    height: "{spacing.address-height}"
  active-coordinate:
    backgroundColor: "{colors.selection}"
    textColor: "{colors.focus}"
    typography: "{typography.active-address}"
  package-heading:
    backgroundColor: "{colors.package-row}"
  quantity-selection:
    backgroundColor: "{colors.selection}"
    textColor: "{colors.ink}"
    typography: "{typography.quantity}"
  traced-source:
    backgroundColor: "{colors.trace}"
  draft-field:
    backgroundColor: "{colors.worksheet}"
    textColor: "{colors.ink}"
    typography: "{typography.draft-quantity}"
    rounded: "{rounded.cell}"
  draft-field-narrow:
    backgroundColor: "{colors.worksheet}"
    textColor: "{colors.ink}"
    typography: "{typography.draft-quantity}"
    rounded: "{rounded.cell}"
    height: "{spacing.quantity-field-narrow}"
  formula:
    backgroundColor: "{colors.worksheet}"
    textColor: "{colors.ink}"
    typography: "{typography.formula}"
  committed-amount:
    backgroundColor: "{colors.worksheet}"
    textColor: "{colors.ink}"
    typography: "{typography.committed-amount}"
  forecast:
    backgroundColor: "{colors.forecast-fill}"
    textColor: "{colors.forecast-ink}"
    typography: "{typography.forecast-comparison}"
  sheet-total:
    backgroundColor: "{colors.package-row}"
    textColor: "{colors.ink}"
    typography: "{typography.sheet-total}"
    height: "{spacing.sheet-total}"
  sheet-total-narrow:
    backgroundColor: "{colors.package-row}"
    textColor: "{colors.ink}"
    typography: "{typography.sheet-total-narrow}"
    height: "{spacing.sheet-total}"
  invalid-quantity-message:
    backgroundColor: "{colors.coordinates}"
    textColor: "{colors.error}"
  apply:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.command}"
    rounded: "{rounded.control}"
    height: "{spacing.command}"
  apply-touch:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.command}"
    rounded: "{rounded.control}"
    height: "{spacing.command-touch}"
---

# Cell Book

## Overview

[Cell Book](../index.html#app=cell-book) is the North Gallery materials estimate. An estimator revises quantities against each item's rate, the committed line amount, and the purchase ceiling. Twelve items belong to three packages. Line amounts, package subtotals, and the sheet total share column D.

## Colors

Separate rows with fine rules and columns with stronger rules. Reserve dark rules for the bottom of the headers and the top of D13. A solid blue perimeter marks selection. An inset dashed outline marks keyboard focus on the cell or input. Slate dots and arrows mark references. The lower amount line uses amber and an arrow to identify a forecast without relying on hue. Red marks an invalid entry or a committed budget breach. An invalid entry also has a double rule and a range message.

## Typography

Use system sans serif and tabular figures. Use 14 px for line amounts, 13 px at widths of 350 px or less, and 16 px for the sheet total, 14 px on narrow screens. Set forecasts and the previous quantity at 11 px. Align both money lines with the trailing edge of D. Use monospace for cell addresses, formulas, and the draft field.

## Layout

Place the purchase ceiling and **Undo** above the formula bar. The address stays in the left compartment of the formula bar. **Edit** and **Trace** have separate positions to the right. Inside the Studio frame, omit the standalone masthead and gallery link.

Pin both header rows and the actual D13 to the worksheet scroller. Put the edit commands below that scroller. Below 561 px wide, use 45 px item rows and 44 px command targets. At 350 px or less, assign 20 px to the index and 50, 58, and 94 px to B, C, and D. Give A the remainder. A can truncate long names and specifications on narrow screens. Selecting A shows the full string in the formula readout's accessible text and tooltip.

At the 320 × 360 px window floor, keep B2, the rate in C2, both D2 amounts, D3, both D13 amounts, and **Apply** in view during the B2 example. The B2 input covers the full 50 × 44 px interior without expanding the visual weight of the entry. Below 360 px tall, keep one full item row between the sticky headers and total. When there is not room for the whole comparison, scroll the worksheet to inspect nearby rows. Below 300 px tall, the document also scrolls. The trailing strip lets a pointer or finger scroll the document without moving worksheet rows. Tab reaches the edit commands even when they start outside the frame.

A frame shrink preserves a selected row that was visible. Scroll the worksheet just enough to clear the sticky headers and total. During an edit, include the next line when both rows fit. If the operator has scrolled the selected row out of view, do not bring it back during resize. Do not move focus or change the selection on resize.

## Elevation & Depth

Keep the worksheet planar and opaque. Retain the pale green material only on the formula bar. Give the address and expression the same opaque white ground as the cells. The headers and D13 cover scrolled content with solid fills and rules. Do not use shadows to distinguish amounts or see-through layers to compare them. In forced colors, use the system canvas and ink for the bar and system highlight for focus.

## Shapes

Keep cells and the in-cell input square. Use 2 px corners for the formula readout and 3 px corners for commands. A corner triangle on B marks a parked draft. An arrow beside a line forecast uses the same mark as **If applied** at D13.

## Motion & Micro-interaction

Recalculate the forecasts as the operator types. Keep the committed amounts on their baselines. Trace reveals its dots, connector, and destination arrow over 180 ms. Selection changes or a second **Trace** press remove the marks immediately.

Apply and Undo show the new amounts immediately. Tint only the changed quantity, line amount, package subtotal, and sheet total for 500 ms. A new selection, edit, trace command, or reversal cancels the tint. The command strip names the completed action. Discard does not play a commit effect. With reduced motion, keep the marks, values, and action text without animation or hover transitions.

When the Studio window becomes inactive or hidden, stop the tint and finish any trace reveal. Keep the reference marks, selection, draft, and Undo history. A window-state notification does not move focus.

## Voice & Content Strategy

Use **Was** for the committed quantity below an active entry. Label the lower baseline **If applied** at the sheet total. Keep the purchase balance committed while drafting. When the input is invalid, remove the forecasts and state the allowed range.

## Components

- **Select and edit.** One click or tap selects a cell. Arrows move among numbered cells in A through D. On B, use **Edit**, double-click, or press F2 to open the input. A digit starts the replacement text. A tap on **Edit** does not depend on a double-tap. While the input has focus, arrows move the text cursor. Home and End move to the field's boundaries without scrolling the sheet. Hold Shift to extend the selection.
- **Apply and recover.** Tab moves through **Discard** and **Apply** when Apply is enabled. Tab never saves. Enter from the field and **Apply** commit valid changes. `x` and values outside 0–999 cannot be applied. Esc and **Discard** cancel without changing booked values. Enter on `02` exits when the booked quantity is `2`, with no forecast, apply message, or history entry. Select another cell to park changed or invalid input. Reopen that B cell to resume. **Undo** restores the row recorded in history without selecting it. Ctrl+Z and Command+Z undo the workbook change outside the text input.
- **Read and trace.** Selecting C2 shows `$12.00 / unit`. Selecting D2 shows `=B2*C2`. D13 shows `=SUM(D1:D12)`. Reading the formula does not turn on Trace. During an edit, the address stays B2 and the expression identifies the dependent D2. **Trace** can mark B2 and C2 as sources while the input retains focus. The D13 trace marks the twelve numbered D cells and ends in D13. It crosses package subtotal rows with a dashed line and no source dot. Blank cells are not sources.

### B2 comparison

Open the [Studio window](../index.html#app=cell-book) from the local `index.html`. Select B2, press **Edit**, and enter `5`. Read the values in the original cells:

```text
B2  ƒx D2 =B2*C2                         Edit   Trace

    A Item          B Qty   C $/unit         D Amount
2   Frame               5      $12.00          $24.00
    Black oak       Was 2                    ↳ $60.00
3   Museum board                              $110.40

13  Sheet total                             $3,059.60
    ↳ If applied                            $3,095.60
    B2 draft                            Discard Apply
```

The ceiling is `$3,600.00` and the balance is `$540.40` during the draft. Apply changes the first package subtotal from `$352.40` to `$388.40` and leaves `$504.40` of the budget. Select D3 and undo. B2 returns to `2` and D13 to `$3,059.60`. D3 stays selected and remains `$110.40`.

### Reference and limits

The [Windows Excel edit instructions](https://support.microsoft.com/en-us/excel/edit-cell-contents) and [Trace Precedents](https://support.microsoft.com/en-us/excel/display-the-relationships-between-formulas-and-cells) inform separate selection, entry, and tracing. [Numbers for Mac](https://support.apple.com/guide/numbers/calculate-values-using-data-in-table-cells-tan727173a8/mac) shows a formula editor and result. Cell Book's Trace does not open a formula editor. Its downstream forecasts, draft parking, non-committing Tab, and Undo without selection movement are local choices, not claims about either spreadsheet.

The [workspace family walkthrough](../../workspace-families.md#spreadsheet--cell-book) traces how B2 feeds D2 before applying a quantity of `5`. The [density guide](../../../visual-design/density-direction.md) explains why the sheet total shares the trailing edge with the amounts.

Only quantities are editable. The sample worksheet calculates fixed formulas and has no persistence across close or reload. A window shorter than the resize floor can require scrolling to compare the same values. The diagram gives the sample values and intended arrangement, not measured geometry or evidence about a physical keyboard or touch device.

## Do's and Don'ts

- Keep the selection perimeter, input focus, and validation visible together.
- Keep one committed sheet total. Do not add a duplicate to the command bar or an editor.
