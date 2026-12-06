---
version: alpha
name: Transfer Ledger
description: File window with paired source and destination evidence when a name collides.
colors:
  primary: '#0968d4'
  focus: '#1876da'
  paper: '#ffffff'
  canvas: '#eef1f5'
  sheet: '#f8f8fa'
  ink: '#242429'
  muted: '#62646b'
  rule: '#e2e3e7'
  destructive: '#a91624'
typography:
  workspace:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: 13px
    lineHeight: 1.35
  decision-title:
    fontSize: 16px
    lineHeight: 1.28
  comparison:
    fontSize: 12px
rounded:
  window: 20px
  decision: 15px
spacing:
  decision-inset: 20px
  narrow-decision-inset: 14px
  decision-action-gap: 7px
components:
  file-window:
    backgroundColor: '{colors.paper}'
    textColor: '{colors.ink}'
    typography: '{typography.workspace}'
    rounded: '{rounded.window}'
  conflict-dialog:
    backgroundColor: '{colors.sheet}'
    textColor: '{colors.ink}'
    rounded: '{rounded.decision}'
    padding: '{spacing.decision-inset}'
  comparison:
    typography: '{typography.comparison}'
  keep-both:
    backgroundColor: '{colors.primary}'
    textColor: '{colors.paper}'
  replace:
    textColor: '{colors.destructive}'
---

## Overview

[File Bay](full-app/index.html) is a file workspace for inspecting a source before a copy, distinguishing it from a same-named destination file, and choosing which operation to commit. Open it in [Interface Studio](../index.html#app=file-bay) to switch between running workspaces.

The window shows one folder or search result at a time. When a copy would overwrite a same-named file, the conflict sheet shows the existing destination file and incoming source file side by side. Each fact occupies a shared row.

## Colors

Keep dense file rows flat on a white workspace. Use a pale sheet and thin rules to separate the comparison from the selected file behind it. In the sheet, **Keep Both** alone has a blue button fill. **Stop** is neutral, and **Replace** uses red text without a red fill. The red label on **Replace** is separate from the inline validation message. Sheet buttons use a 2 px blue focus outline with a 1 px outer offset. A focused, selected `.fb-file` uses a 2 px white outline with a 3 px inset against its blue selection. See `:focus-visible` in [window styles](full-app/finder.css), `.fb-operation-buttons` in [operation styles](full-app/operations.css), and `.fb-file[aria-pressed='true']:focus-visible` in [navigation styles](full-app/nav.css#L187).

## Typography

Use the system stack at 13 px for file work and 16 px for the decision heading. In `.fb-operation-comparison`, use 12 px tabular figures. Emphasize size and modification values instead of the repeated filename. Wrap complete paths in both evidence columns. Do not imply which object a duplicated name refers to without its parent.

## Layout

At 1200 px, the selected Delivery row and Preview remain visible behind the sheet. At 704 px, the sheet keeps Existing and Incoming on the same row, with **Stop**, **Replace**, and **Keep Both** visible. The window compacts auxiliary toolbar controls at 920 px and reduces sidebar and Preview widths at 740 px. Below 560 px, the window becomes one main grid column. The dialog's own rule at 520 px reduces padding to 14 px and gives actions and fields a 36 px minimum height. Do not describe the separate Preview pane as an inventory of the source.

## Elevation & Depth

The window edge and sidebar separate navigation from the file list. The 15 px decision sheet gets a scrim and a stronger shadow than the 20 px main window. Inside the dialog, no shadow separates the items. The comparison is a table with one row per fact and fixed columns, not two independently scrolling cards.

## Motion & Micro-interaction

The conflict, name validation, and completed copy change without a transition in [operation styles](full-app/operations.css). There is no arrival animation for the copied file and no reduced-motion variant for this flow. On **Stop**, focus returns without writing the copy. **Keep Both** focuses the newly named row after commit.

## Voice & Content Strategy

Name the destination folder in the heading. Label its file **Existing** and the source file **Incoming**. Use an explicit verb for each outcome. An invalid proposal keeps the entered name and explains how to correct it. Do not imply a disk or cloud operation from a local fixture.

## Components

- **File project path.** [The window](full-app/index.html) exposes `#content`, `#preview`, and `#pathbar`. Use real parent paths in search results and the decision sheet. The currently previewed item and the clipboard source are independent.
- **Conflict comparison.** [The transfer controller](full-app/objects.js) renders `.fb-operation-comparison` with **Where**, **Size**, and **Modified** beside both names. Project `Mix.wav` is 192,044 bytes. Delivery `Mix.wav` is 160,044 bytes. Compare the files by those facts and the original preview, not a second icon treatment.
- **Commit and recovery.** **Stop** writes nothing. **Keep Both** requires a distinct name. **Replace** targets the existing destination. Undo removes the newly added item or restores the replaced record, not the source. Check that switching tabs leaves the source clipboard and search focus intact.

## Do's and Don'ts

Keep the evidence visible before commit. Give only **Keep Both** a filled primary button in the conflict sheet. Do not style file rows as cards or ask the operator to compare separate cards.
