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

In [File Bay](full-app/index.html), inspect the source file before copying it. If the destination has a file with the same name, compare the two before choosing an operation. Choose **File Manager** in [Interface Studio](../index.html#app=file-bay) to open File Bay alongside other running workspaces.

The window shows one folder or set of search results at a time. If the destination already contains a file with the same name, the conflict sheet shows the existing destination file and incoming source file side by side. Each comparison row shows the same fact for both files.

## Recording comparison

Keep the folder tabs, sortable columns, and keyboard selection in `full-app/navigation.js` and `full-app/nav.css`. At 520 px, use Quick Look for the same playback controls.

Show the recording’s peak envelope in Preview. Start on Project's six-second mix. Seek by pointer or keyboard, then compare it with Delivery's five-second mix. Keep the filename and duration with the preview, not the clipboard.

## Colors

Light uses white file rows and a pale sheet. Dark uses charcoal rows, a translucent slate sidebar and a lighter graphite sheet. Keep the same blue selection and preserve the original artwork, document paper and waveform in both appearances.

Keep dense file rows flat. Use thin rules to separate the comparison from the selected file behind it. In the sheet, **Keep Both** alone has a blue button fill. **Stop** is neutral, and **Replace** uses red text without a red fill. The red label on **Replace** is separate from the inline validation message. Sheet buttons use a 2 px blue focus outline with a 1 px outer offset. A focused, selected `.fb-file` uses a 2 px white outline with a 3 px inset against its blue selection. See `:focus-visible` in [window styles](full-app/finder.css), `.fb-operation-buttons` in [operation styles](full-app/operations.css), and `.fb-file[aria-pressed='true']:focus-visible` in [navigation styles](full-app/nav.css#L187).

## Typography

Use the system stack at 13 px for the file workspace and 16 px for the decision heading. In `.fb-operation-comparison`, use 12 px tabular figures. Emphasize size and modification values instead of the repeated filename. Wrap the complete path in each comparison column so the parent folder identifies each file.

## Layout

At 1200 px, the selected Delivery row and Preview remain visible behind the sheet. At 704 px, the sheet keeps Existing and Incoming side by side and shows **Stop**, **Replace**, and **Keep Both**. The window compacts auxiliary toolbar controls at 920 px and narrows the sidebar and Preview at 740 px. Below 560 px, the window uses one main grid column. At 520 px, the dialog itself reduces padding to 14 px and gives actions and fields a 36 px minimum height. Preview shows the selected item, not an inventory of the clipboard source.

## Elevation & Depth

The window edge and sidebar separate navigation from the file list. The 15 px decision sheet gets a scrim and a stronger shadow than the 20 px main window. Inside the dialog, no shadow separates the items. The comparison is a table with one row per fact and fixed columns, not two independently scrolling cards.

## Motion & Micro-interaction

The conflict sheet, name validation, and completed copy appear without transitions in [operation styles](full-app/operations.css). The copied file has no arrival animation, and the copy flow has no separate reduced-motion variant. **Stop** returns focus without writing the copy. After a successful **Keep Both**, focus moves to the newly named row.

## Voice & Content Strategy

Name the destination folder in the heading. Label its file **Existing** and the source file **Incoming**. Use an explicit verb for each outcome. If the proposed name is invalid, keep it in the field and explain how to correct it. The local fixture does not copy files on disk or in the cloud.

## Components

- **File project path.** [The window](full-app/index.html) exposes `#content`, `#preview`, and `#pathbar`. Use real parent paths in search results and the decision sheet. The currently previewed item and the clipboard source are independent.
- **Conflict comparison.** [The transfer controller](full-app/objects.js) renders `.fb-operation-comparison` with **Where**, **Size**, and **Modified** beside both names. Project `Mix.wav` is 192,044 bytes. Delivery `Mix.wav` is 160,044 bytes. Compare the files by those facts and the original preview, not a second icon treatment.
- **Commit and recovery.** **Stop** writes nothing. **Keep Both** requires a distinct name. **Replace** targets the existing destination. Undo removes the newly added item or restores the replaced record, not the source. Check that switching tabs leaves the source clipboard and search focus intact.

## Do's and Don'ts

Keep the evidence visible before commit. Give only **Keep Both** a filled primary button in the conflict sheet. Do not style file rows as cards or ask the operator to compare separate cards.
