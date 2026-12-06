---
version: alpha
name: Cashbook
description: A checking register that compares bank records with ledger entries and forecasts cash.
colors:
  primary: "#255DAB"
  pressed: "#184984"
  on-primary: "#FFFFFF"
  page: "#F7F6F3"
  paper: "#FFFFFF"
  ink: "#34312E"
  muted: "#635D56"
  column-header: "#F4F2ED"
  rule: "#DDD9D1"
  selected: "#EDF3FB"
  statement: "#F8F7F4"
  bank-stock: "#F4EDDB"
  stock-field: "#EEE5D1"
  stock-edge: "#88754F"
  stock-turn: "#D7C8A8"
  selection-rule: "#A0B5D1"
  plot-axis: "#837A70"
  mismatch: "#784712"
  mismatch-field: "#FFF3DC"
  match: "#2F6249"
  receipt: "#EDF5EF"
  focus: "#202A64"
typography:
  title:
    fontFamily: system-ui, sans-serif
    fontSize: 24px
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: -0.025em
  title-compact:
    fontFamily: system-ui, sans-serif
    fontSize: 22px
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: -0.025em
  body:
    fontFamily: system-ui, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.4
  account-context:
    fontFamily: system-ui, sans-serif
    fontSize: 12px
    fontWeight: 700
    lineHeight: 1.4
  transaction:
    fontFamily: system-ui, sans-serif
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.2
  column-label:
    fontFamily: system-ui, sans-serif
    fontSize: 12px
    fontWeight: 700
    lineHeight: 1.2
  amount:
    fontFamily: system-ui, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.4
  amount-compact:
    fontFamily: system-ui, sans-serif
    fontSize: 11px
    fontWeight: 700
    lineHeight: 1.4
  comparison:
    fontFamily: system-ui, sans-serif
    fontSize: 15px
    fontWeight: 650
    lineHeight: 20px
  comparison-compact:
    fontFamily: system-ui, sans-serif
    fontSize: 14px
    fontWeight: 650
    lineHeight: 20px
  comparison-amount:
    fontFamily: system-ui, sans-serif
    fontSize: 18px
    fontWeight: 700
    lineHeight: 20px
  comparison-amount-compact:
    fontFamily: system-ui, sans-serif
    fontSize: 16px
    fontWeight: 700
    lineHeight: 20px
  field-note:
    fontFamily: system-ui, sans-serif
    fontSize: 10px
    fontWeight: 400
    lineHeight: 13px
  decision:
    fontFamily: system-ui, sans-serif
    fontSize: 11px
    fontWeight: 400
    lineHeight: 1.4
spacing:
  cell-inline: 13px
  cell-inline-compact: 5px
  cell-inline-mid: 8px
  row-min: 38px
  heading-height: 34px
  filter-height: 36px
  command-face: 32px
  comparison-row: 40px
  comparison-header: 27px
  comparison-gutter: 62px
  compact-comparison-gutter: 50px
  comparison-inset: 12px
  compact-comparison-inset: 10px
  compact-target-min: 44px
  source-edge: 3px
  plot-height: 131px
  plot-height-compact: 115px
rounded:
  controls-and-register: 4px
components:
  register:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.controls-and-register}"
  transaction-name:
    typography: "{typography.transaction}"
  register-cell:
    padding: "{spacing.cell-inline}"
  compact-register-cell:
    padding: "{spacing.cell-inline-compact}"
  mid-register-cell:
    padding: "{spacing.cell-inline-mid}"
  register-row:
    height: "{spacing.row-min}"
  register-header:
    backgroundColor: "{colors.column-header}"
    textColor: "{colors.ink}"
    typography: "{typography.column-label}"
    height: "{spacing.heading-height}"
  register-rule:
    backgroundColor: "{colors.rule}"
  active-filter:
    backgroundColor: "{colors.selected}"
    textColor: "{colors.primary}"
    height: "{spacing.filter-height}"
    rounded: "{rounded.controls-and-register}"
  account-name:
    typography: "{typography.title}"
  compact-account-name:
    typography: "{typography.title-compact}"
  window-account-name:
    typography: "{typography.account-context}"
  view-switch:
    height: "{spacing.compact-target-min}"
  selected-transaction:
    backgroundColor: "{colors.selected}"
  selected-edge:
    backgroundColor: "{colors.primary}"
    width: "{spacing.source-edge}"
  reconciliation-sheet:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    padding: "{spacing.comparison-inset}"
  bank-statement:
    backgroundColor: "{colors.bank-stock}"
    textColor: "{colors.ink}"
    typography: "{typography.comparison}"
    height: "{spacing.comparison-row}"
  bank-column-header:
    backgroundColor: "{colors.stock-field}"
    textColor: "{colors.ink}"
    height: "{spacing.comparison-header}"
  bank-edge:
    backgroundColor: "{colors.stock-edge}"
  comparison-field-label:
    textColor: "{colors.muted}"
    typography: "{typography.field-note}"
  candidate-choice:
    backgroundColor: "{colors.statement}"
    textColor: "{colors.ink}"
    height: "{spacing.compact-target-min}"
  selected-candidate:
    backgroundColor: "{colors.selected}"
    textColor: "{colors.ink}"
    height: "{spacing.compact-target-min}"
  mismatch-reason:
    textColor: "{colors.mismatch}"
    typography: "{typography.decision}"
  mismatch-field:
    backgroundColor: "{colors.mismatch-field}"
    textColor: "{colors.mismatch}"
    typography: "{typography.field-note}"
  linked-ledger-heading:
    backgroundColor: "{colors.receipt}"
    textColor: "{colors.match}"
    height: "{spacing.comparison-header}"
  amount:
    textColor: "{colors.ink}"
    typography: "{typography.amount}"
  compact-amount:
    textColor: "{colors.ink}"
    typography: "{typography.amount-compact}"
  forecast-plot:
    textColor: "{colors.muted}"
    height: "{spacing.plot-height}"
  compact-forecast-plot:
    textColor: "{colors.muted}"
    height: "{spacing.plot-height-compact}"
  forecast-axis:
    backgroundColor: "{colors.plot-axis}"
  reconcile-face:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    height: "{spacing.command-face}"
    rounded: "{rounded.controls-and-register}"
  command-target:
    height: "{spacing.compact-target-min}"
  pressed-reconcile-face:
    backgroundColor: "{colors.pressed}"
    textColor: "{colors.on-primary}"
  focus-ring:
    backgroundColor: "{colors.focus}"
---

# Cashbook

## Overview

Open [Cashbook in Interface Studio](../index.html#app=cashbook) to reconcile a checking account. Cashbook opens on the Harbour Editions deposit for June 24, INV-022, and +$143.00. The worksheet compares the bank statement with a ledger candidate before linking them. The ledger and forecast show the effect of that link.

## Colors

Use dark ink on warm bank stock and white ledger paper. Ink on bank stock has 11.07:1 contrast, and the bank edge has 3.82:1 against the stock. In the table, reserve amber for unequal candidate fields, at 7.05:1 on the pale amber fill. The dashed underline and the central ≠ sign identify the difference without the fill. Use green on the linked ledger heading at 6.38:1. White on the blue command face has at least 6.50:1 contrast. Mark keyboard focus with a separate indigo outline.

## Typography

Use 12 px system sans-serif for the account name in the window. The standalone title is 24 px, or 22 px at widths of 660 px or less. Use 15 px comparison values and 18 px amounts. In worksheet panes narrower than 375 px, use 14 px values and 16 px amounts. Keep signed tabular figures and cents. An em dash in the cleared balance column means the entry is pending.

## Layout

Keep the bank statement on the left and the candidate on the right. Use one shared row per field: date, reference, and amount. Put the field label and comparison sign in the center. Put a short reason above the changed candidate value. Give the bank and candidate values the same baseline. Put **Find & Match** at the left of the decision strip and **Reconcile** at the right. The candidate index opens below the decision strip.

In Interface Studio, place the worksheet and forecast to the left of the ledger at frame widths of 820 px or more. Let each pane scroll independently. Below 820 px, expose **Reconcile**, **Ledger**, and **Forecast** views and open on **Reconcile**. At 320 × 360 px, keep the comparison in place above the independently scrolling actions. In shorter panes, pin both column headings to the comparison scroll area and leave room for the focused action. If the frame is shorter than 210 px, let the page scroll without a fixed comparison. Draw command faces at 32 px inside 44 px targets. Candidate buttons, the search field, and the view switches also have 44 px minimum targets.

In a narrow window, selecting a ledger row opens **Reconcile** and focuses the comparison. Selecting a chart point in Interface Studio also focuses the comparison. Keep focus in the current pane on resize. If the view switcher hides while focused, move focus into the selected pane.

Size the register columns to the register pane. Keep the date, signed amount, and cleared balance on one line in separate columns. Below 560 px of pane width, show references under their payees instead of in a separate column. At 440 px and below, retain the invoice IDs that distinguish repeated payees. The standalone page keeps the worksheet, register, and forecast in one workspace.

## Elevation & Depth

Give the source column a warm stock edge. Keep the ledger column and its values flat. Mark **Linked entry** with a double rule below its heading. Keep the heading on the same line as the bank heading so linking or unlinking does not move the values. In forced colors, keep the bank edge, the linked rule, the selection indicator, and the comparison signs visible. Keep the solid and dashed forecast strokes distinct.

On **Reconcile**, use a solid blue face on hover and an inset shadow on press. Keep the button target and focus outline fixed. Use a dashed face border when **Reconcile** is unavailable.

In forced colors, use system button colors for ledger filters and system highlight colors for the selected filter. Keep the native **Include pending** checkbox in the system palette. Show a press with a dashed border or outline without covering the label, checkbox, or keyboard focus ring.

## Shapes

Use 4 px corners on the ledger frame and command faces. Keep the comparison columns and candidate index square to preserve their shared edges.

## Motion & Micro-interaction

Shift the candidate values by up to 4 px and settle them in 140 ms. Keep the source values and row baselines stationary. Extend the double rule beneath the linked entry heading in 180 ms. Removing the link retracts the same rule. Rapid reversals start from the displayed position. Motion does not delay an update or block input. When the window goes inactive or hides, finish the motion without changing the draft, links, filters, or forecast. With reduced motion, show the new state immediately.

## Voice & Content Strategy

Give the reason beside the evidence. For INV-021, show that the entry is already cleared. Mark the earlier date, different reference, and $81.35 difference in their own rows. For the unpaid INV-023, mark only the reference and say **Reference differs**. Keep **Reconcile** unavailable for both. Name the linked entry in the result and in **Unreconcile**.

## Components

**Candidate index.** Open **Find & Match** to search by payee or reference and select a candidate. Selection changes only the comparison. **Cancel** or Escape restores the suggested candidate and returns focus to **Find & Match**. INV-023 is an unpaid invoice. It is available in the index but absent from the deposit ledger and forecast.

**Linked ledger entry.** **Reconcile** links the exact pending match to the bank statement. It leaves both records visible. **Unreconcile** opens a confirmation for the named entry. **Keep link** or Escape closes the confirmation. **Remove link** removes only that link. There is no separate last-action Undo. Select a linked entry again in **All** or **Cleared** to return to its worksheet. The filters affect only the ledger. A filtered-out entry stays in the worksheet until you select another entry.

**Forecast.** Keep the June 1 to 26 and $0 to $500 axes fixed. Draw cleared cash with a solid line and projected cash with a dashed line. When they coincide, draw one line and show both exact totals. With **Include pending** on, linking INV-022 raises cleared cash from $273.60 to $416.60. Removing the link restores $273.60. The projection remains $278.65 and its dashed line does not move. Select a chart point to inspect its ledger entry. Use ledger controls as an alternative to tightly spaced chart points. In the standalone page, chart points are interactive above 800 px.

## Do's and Don'ts

Keep the source, candidate, and result in the worksheet. Do not turn the worksheet into an expandable ledger row. Do not animate money values or the unchanged projection.
