---
version: alpha
name: Ruled Register
description: A bank workspace that keeps the statement, candidate records, and reconciliation difference visible.
colors:
  primary: "#0073b8"
  primary-hover: "#004c82"
  on-primary: "#ffffff"
  surface: "#ffffff"
  canvas: "#f1f3f5"
  ink: "#192b3a"
  muted: "#536475"
  link: "#006ca7"
  rule: "#cdd6de"
  wash: "#f4f7f9"
  statement: "#f0f6fa"
  chosen: "#e8f5fb"
  selected-summary: "#edf6fa"
  suggestion: "#e9f6ed"
  suggestion-ink: "#164d38"
  balanced: "#e2f4ea"
  balanced-ink: "#175642"
  conflict: "#fce9ed"
  conflict-ink: "#a82936"
  focus: "#0055a1"
typography:
  body:
    fontFamily: Arial, Helvetica, sans-serif
    fontSize: 14px
    lineHeight: 1.45
  control:
    fontFamily: Arial, Helvetica, sans-serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.3
  table-heading:
    fontSize: 12px
    fontWeight: 700
  statement-amount:
    fontSize: 17px
    fontWeight: 700
  balance:
    fontSize: 19px
rounded:
  status: 3px
  control: 4px
  dialog: 6px
spacing:
  tool-gap: 8px
  evidence-gap: 18px
  compact-gutter: 10px
components:
  reconcile-button:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.control}"
    typography: "{typography.control}"
  reconcile-button-hover:
    backgroundColor: "{colors.primary-hover}"
    textColor: "{colors.on-primary}"
  bank-page:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
  statement-caption:
    textColor: "{colors.muted}"
  statement-link:
    textColor: "{colors.link}"
  statement-slip:
    backgroundColor: "{colors.statement}"
    textColor: "{colors.ink}"
    typography: "{typography.statement-amount}"
  candidate-table:
    backgroundColor: "{colors.surface}"
  candidate-heading:
    backgroundColor: "{colors.wash}"
    typography: "{typography.table-heading}"
  chosen-candidate:
    backgroundColor: "{colors.chosen}"
  selected-summary:
    backgroundColor: "{colors.selected-summary}"
    textColor: "{colors.ink}"
  suggested-match:
    backgroundColor: "{colors.suggestion}"
    textColor: "{colors.suggestion-ink}"
  balance-status:
    backgroundColor: "{colors.balanced}"
    textColor: "{colors.balanced-ink}"
    rounded: "{rounded.status}"
  conflict-status:
    backgroundColor: "{colors.conflict}"
    textColor: "{colors.conflict-ink}"
    rounded: "{rounded.status}"
---

# Cashbook

## Overview

Ruled Register describes the [Cashbook example](experience/index.html) in Interface Studio. The example uses local records and does not connect to a bank.

A bookkeeper must match a bank statement line without mistaking an equal amount for the same payment. White tables, flat blue controls, and thin rules keep dates, references, and amounts visible together. The statement remains a separate record from the account transactions it can match.

## Bank reconciliation

Show the dated statement history under each bank balance. Show how much of a line the draft covers as records are checked, without inferring identity from a zero balance. Keep Home customization, the independent statement and ledger, and explicit posting. From `experience/index.html`, follow the checking account into Find & Match by pointer or keyboard; at 320px compare references above the scrolling candidates.

## Colors
+
+Light mode uses white tables. Dark mode uses slate tables and lighter rules. Keep the blue selection distinct from the green suggestion in both modes so a checked record never implies a posted match.

Blue identifies actions, links, and navigation, not match validity. The selected row and its summary have separate pale blue fills. A suggested match can also be mint, so color alone does not show that a reconciliation has been posted. The checkbox shows the draft selection. The difference text shows whether it balances, and the transaction status shows whether it was posted. `:where(:focus-visible)` draws a 2px blue outline with a 2px offset. The menu places the outline inside the row.

See `@experience/base.css` for root colors and controls. In `@experience/bank.css`, `.bank-statement-slip`, `.bank-chosen`, `.bank-selected-at-line`, `.bank-suggestion`, and `.bank-status` assign the colors to different records and states.

## Typography

Use regular body text for transaction evidence and 12px bold text for ruled table headings. Date and reference remain text, while right-aligned `.hid-worklist-number` amounts use tabular figures and never wrap. The statement amount is 17px bold; 19px balances sit above the bank tabs. The work area heading uses `clamp(21px, 3vw, 27px)`, not the amount style.

## Layout

The wide `.bank-pair` places the statement beside the matching controls in `0.88fr` and `1.12fr` columns. Below, three numbered stages show search, selected records, and the difference. Show the reference on the statement, in the candidate table, and in the selected-record review. A zero difference does not establish that the references match.

At a bank container width of 520px or less, the pair takes equal columns and bank controls grow to 44px minimum height. The comparison stacks at 285px or less. The 500px candidate table scrolls inside `.bank-scroll`. The selected-record review presents each selected date, reference, and amount together outside the scrolling table.

Edit line items directly in the cells. Use the table rules to separate columns and rows. Outline only the cell being edited. In a wide invoice editor, line amounts, subtotal, tax, and total share a right edge. When the line table scrolls horizontally, the totals remain outside the scroll area.

## Elevation & Depth

The statement and tables use borders rather than shadows. `.bank-menu-list` uses `0 5px 14px #14253522` for an overlapping menu. The compact filter panel becomes part of the normal layout and drops its shadow. Confirmation uses a separate dialog and the base `#17233166` scrim.

## Shapes

Tables and evidence rows use straight rules. Most buttons and the match panel use 4px corners. Status labels use 3px corners. A selected checkbox is a draft state, separate from the more strongly outlined keyboard focus.

## Motion & Micro-interaction

Finding and matching records changes the totals and row state without a match animation. In `@experience/entry.css`, `.entry-menu` enters with a 100ms `ease-out` opacity animation. The reduced-motion rule disables it. Navigation animation must never signal that a payment was reconciled.

## Components

**Statement slip and selected records.** In `@experience/model.js`, the Northline statement is for $1,248.00 on November 24, 2026, with reference `SET-4831`. The matching $800.00 and $448.00 payments share that date and reference. The $1,248.00 decoy is dated November 23 and uses `SET-4827`. `bindWorksheet` in `@experience/bank.js` keeps the statement separate from the selected records and puts the exact difference beside **Reconcile**.

**Difference and recovery.** **Reconcile** requires at least one selected transaction and a valid allocation that balances. It does not check whether the references match. Before posting, the bookkeeper compares the reference, date, and amount to identify the right records. The interface states whether the amount is short or over or the allocation is invalid. Cancel clears the draft and returns to **Find & Match**. On a linked account transaction, **Options → Unreconcile** removes only the reconciliation link after confirmation. In the independent check, the same statement returned to the queue and the account transaction remained with its original amount. **Remove & Redo** can remove an account transaction.

## Do's and Don'ts

- Compare identity and amount before posting. Do not describe **Difference 0.00** as a reference check or as a posted status.
- On a narrow screen, use the selected-record review to compare the date, reference, and amount before reconciling. The equal-amount `SET-4827` fixture row balances, but its date and reference differ from the statement.
