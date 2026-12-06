---
version: alpha
name: Receipt Library
description: Read two original receipts side by side and see where each will go before filing.
colors:
  primary: "#245AD9"
  primary-hover: "#1E4CBB"
  on-primary: "#FFFFFF"
  canvas: "#FFFFFF"
  register: "#F8FAFF"
  table-heading: "#EDF2FA"
  ink: "#242B38"
  muted: "#545F72"
  provenance: "#46546A"
  bench: "#DCE5EE"
  bench-edge: "#AEBDCE"
  evidence-rule: "#DED9CB"
  receipt-stock: "#FFFAF0"
  invoice-stock: "#FFFFFF"
  print: "#252821"
  difference: "#F1DDCA"
  difference-ink: "#542714"
  selected: "#EBF3FF"
  open-record: "#2864F0"
  attention: "#883C25"
  moved: "#245B47"
  focus: "#143A8A"
typography:
  body:
    fontFamily: system-ui
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
  move-action:
    fontFamily: system-ui
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.5
  register-amount:
    fontFamily: system-ui
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.5
  receipt-print:
    fontFamily: ui-monospace
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.35
  receipt-print-compact:
    fontFamily: ui-monospace
    fontSize: 11px
    fontWeight: 400
    lineHeight: 1.35
  invoice-print:
    fontFamily: system-ui
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.35
spacing:
  bench-width: 860px
  stock-width: 300px
  stock-width-enlarged: 370px
  stock-inline: 16px
  stock-inline-compact: 6px
  pane-breakpoint: 820px
  zoom-breakpoint: 520px
  reference-height: 50px
  zoom-target: 44px
  include-target: 44px
  utility-target: 38px
  move-target: 46px
  open-record-rule: 3px
  focus-ring: 2px
rounded:
  button: 5px
  action: 8px
  move-slip: 5px
components:
  register:
    backgroundColor: "{colors.register}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
  register-amount:
    typography: "{typography.register-amount}"
  current-folder:
    backgroundColor: "{colors.selected}"
    textColor: "{colors.primary}"
    rounded: "{rounded.button}"
  comparison-picker:
    backgroundColor: "{colors.canvas}"
    rounded: "{rounded.button}"
    height: "{spacing.utility-target}"
  receipt-reference:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    height: "{spacing.reference-height}"
  zoom-control:
    textColor: "{colors.primary}"
    width: "{spacing.zoom-target}"
    height: "{spacing.reference-height}"
  filing-commands:
    backgroundColor: "{colors.register}"
    padding: "7px 12px"
  comparison-bench:
    backgroundColor: "{colors.bench}"
    width: "{spacing.bench-width}"
    textColor: "{colors.print}"
  receipt-original:
    backgroundColor: "{colors.receipt-stock}"
    textColor: "{colors.print}"
    typography: "{typography.receipt-print}"
    width: "{spacing.stock-width}"
    padding: "13px 16px"
  receipt-original-compact:
    backgroundColor: "{colors.receipt-stock}"
    typography: "{typography.receipt-print-compact}"
    padding: "8px 6px"
  enlarged-original:
    width: "{spacing.stock-width-enlarged}"
  provenance-note:
    textColor: "{colors.provenance}"
  invoice-original:
    backgroundColor: "{colors.invoice-stock}"
    textColor: "{colors.print}"
    typography: "{typography.invoice-print}"
  include-control:
    height: "{spacing.include-target}"
  keep-control:
    textColor: "{colors.primary}"
    height: "{spacing.include-target}"
  unequal-value:
    backgroundColor: "{colors.difference}"
    textColor: "{colors.difference-ink}"
  included-register-row:
    backgroundColor: "{colors.selected}"
    textColor: "{colors.ink}"
  open-record-rule:
    backgroundColor: "{colors.open-record}"
    width: "{spacing.open-record-rule}"
  unavailable-record:
    textColor: "{colors.attention}"
  moved-record:
    textColor: "{colors.moved}"
  move-result-heading:
    backgroundColor: "{colors.table-heading}"
  move-slip-heading:
    backgroundColor: "{colors.selected}"
  move-slip:
    backgroundColor: "{colors.canvas}"
    rounded: "{rounded.move-slip}"
  focus-outline:
    backgroundColor: "{colors.focus}"
    width: "{spacing.focus-ring}"
  move-action:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.action}"
    typography: "{typography.move-action}"
    height: "{spacing.move-target}"
    padding: "9px 16px"
---

# Receipt Library

## Overview

Open [Receipt Library in Interface Studio](../index.html#app=receipt-library) to tell similar purchases apart before filing. **Compare matching Elm receipts** opens two purchases with the same merchant, filename, date, total, and line items. The printed times and receipt numbers distinguish them. **Find Juniper receipts** opens the search used for the replacement and read-only cases.

## Colors

Keep the register, reference bars, and filing controls opaque. A pale blue fill marks checked rows. A 3 px blue rule marks the open reference. Keep the 2 px keyboard outline separate from both.

Use warm stock for receipts and white stock for invoices. Mark unequal dates and totals in the reference bars. Keep the original print unmarked. Pair green with a check for receipts that can move. Pair rust with a lock for a read-only copy. A removed receipt has a cached original and a separate warning.

## Typography

Use 14 px system sans-serif for default controls and 13 px for register lines. Align tabular amounts at the trailing edge. Set receipt print in monospace and invoice print in system sans-serif. Use bold, tabular values for the printed time and receipt number.

## Layout

In a wide window, keep the register beside the comparison. Place the reference bars above the two originals and align each decision with its original below. Limit the comparison width to 860 px. The original bays scroll independently. The comparison picker shows the reference and date when closed. Its menu includes the merchant.

At 820 px or less, show one work area at a time. **Register** and **Compare** switch areas without clearing the search, open receipt, or checked set. Keep the original papers side by side at the 320 px window width. At a comparison width of 520 px or less, enlargement uses both paper bays for one original. Both reference bars and filing decisions stay visible. In wider comparisons, enlargement widens the selected bay and leaves the other paper visible.

Keep the filing commands in a dedicated row at the bottom of the window. The row stays separate from the scrolling paper bays and batch slip. The Studio owns the title, window controls, and gallery navigation.

## Elevation & Depth

Set opaque paper on a recessed blue-gray bench. Give each sheet a light upper edge and a contact shadow. The warm receipt has a dotted cut edge. The bright invoice has a straight edge. Keep the controls and result flat. In forced colors, keep document outlines and selection rules without relying on shadows.

## Shapes

Keep the originals rectangular. Give zoom controls and filing decisions a 44 px target. Make the primary filing button at least 46 px tall. Put **Keep** and **Include** outside the paper so the commands cannot be mistaken for print.

## Motion & Micro-interaction

Enlarge or fit a paper in 160 ms. A repeat press starts at the paper's current position. Keep both reference bars and decision positions fixed. With reduced motion, change the paper size immediately.

When the originals cover every checked receipt, **Review move** restores the fitted pair in the same order and shows the outcome under each original. When a checked receipt is outside the pair, open the move slip first. Show each checked receipt's reference, merchant, filename, and amount immediately, without an entrance animation. Keep the pair available through **Back to originals**. Disable confirmation until the move slip is in view again.

Focus **Cancel** without scrolling away from the current evidence. **Cancel** or Escape returns focus to **Review move** if a checked target remains. Otherwise, focus the register search.

## Voice & Content Strategy

Name the destination under each original. In the move slip, identify a missing receipt, name its replacement, and say the replacement is not selected. In a partial result, show which receipts moved and which stayed in Inbox. If browser storage is unavailable, say the changes will not survive reload.

## Components

**Original.** The reference bar identifies the library record. The paper shows the printed receipt number. In the Elm pair, RC-1049 shows `08:24:19` and `EH-0821`; RC-1054 shows `14:37:05` and `EH-0893`.

**Filing decision.** A checked **Include** box marks a move target. **Keep** excludes that record from the move and preserves the explicit decision. The active reference tracks only the original being inspected. **Review move** does not file anything.

**Move result.** Use separate rows for filed and read-only receipts. Focus the result heading after a move. **Undo last move** restores only the IDs that moved and returns them to their original Inbox order.

## Do's and Don'ts

Keep the left and right originals in order when the operator changes the active reference or returns from the move slip. Do not use paper color to indicate which receipt will move.
