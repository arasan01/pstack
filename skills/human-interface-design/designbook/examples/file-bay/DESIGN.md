---
version: alpha
name: File bay
description: A two-folder workspace for copying Project files into Delivery without replacing existing files.
colors:
  ground: "#F7F5F2"
  paper: "#FFFFFF"
  delivery: "#FBF9F5"
  sand: "#EEE9E2"
  ink: "#24201E"
  muted: "#605850"
  rule: "#DED6CB"
  edge: "#8B7E70"
  primary: "#0054D1"
  focus: "#2C65BD"
  source: "#E5EEFF"
  warm: "#694619"
  warning: "#F9EFE0"
  error: "#A02E22"
typography:
  filename:
    fontFamily: "system-ui, sans-serif"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.35
  metadata:
    fontFamily: "system-ui, sans-serif"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.35
  column:
    fontFamily: "system-ui, sans-serif"
    fontSize: 11px
    fontWeight: 620
    lineHeight: 1.35
spacing:
  file-row: 32px
  compact-file-row: 38px
  touch-file-row: 42px
  command: 34px
  compact-command: 38px
  touch-command: 44px
  header-row: 24px
  compact-header-row: 21px
rounded:
  command: 4px
components:
  workbar:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
  project-path:
    backgroundColor: "{colors.source}"
  delivery-path:
    backgroundColor: "{colors.sand}"
  path-inset:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
  shelf-divider:
    backgroundColor: "{colors.edge}"
  column-heading:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.muted}"
    height: "{spacing.header-row}"
    typography: "{typography.column}"
  compact-column-heading:
    height: "{spacing.compact-header-row}"
  project-row:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    height: "{spacing.file-row}"
    typography: "{typography.filename}"
  delivery-row:
    backgroundColor: "{colors.delivery}"
    textColor: "{colors.ink}"
    typography: "{typography.filename}"
  row-rule:
    backgroundColor: "{colors.rule}"
  compact-file-row:
    height: "{spacing.compact-file-row}"
  touch-file-row:
    height: "{spacing.touch-file-row}"
  file-metadata:
    textColor: "{colors.muted}"
    typography: "{typography.metadata}"
  project-selection:
    backgroundColor: "{colors.source}"
  delivery-selection:
    backgroundColor: "{colors.sand}"
  copy-mark:
    textColor: "{colors.primary}"
  keyboard-outline:
    backgroundColor: "{colors.focus}"
  ordinary-command:
    rounded: "{rounded.command}"
    height: "{spacing.command}"
  compact-command:
    height: "{spacing.compact-command}"
  touch-command:
    height: "{spacing.touch-command}"
  conflict-heading:
    backgroundColor: "{colors.warning}"
    textColor: "{colors.warm}"
  filename-error:
    textColor: "{colors.error}"
  copy-with-new-name:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.paper}"
    rounded: "{rounded.command}"
---

# File bay

## Overview

The [File bay window](../index.html#app=file-bay) is for a studio operator preparing client files. **Copy** always uses the selected Project file and writes to Delivery. Inspecting a Delivery row never changes that direction or the Project selection. The study uses sample files and does not write to disk.

## Colors

Use white for the Project shelf and warm off-white for Delivery. A pale blue address bar identifies the source. Keep Delivery's address bar neutral even when it has focus. A leading rule and heavier filename mark selection. Use a separate, inset focus outline. In forced colors, keep the selection rule and the focus outline visible.

Use blue on the copy glyph and the **Copy with new name** decision button. Use the amber heading only for a filename conflict. Reserve red for an invalid name, and pair it with a message that explains how to correct the name.

## Typography

Use the system font at 13 px for file names and 12 px for file facts. Use 11 px for column labels and right-align sizes. Set sizes and dates with tabular figures. In a conflict, bold the values that differ, not the entire version. Fit names on one line in the shelves and show full, wrapping names and paths in the decision and file details.

## Layout

Put **Copy**, **Copy As**, and **Undo** above the two inventories. Keep a full path and file count above each shelf. On a wide window, put Project on the left and Delivery on the right. At 650 px or less, stack the full-width shelves with Project above Delivery. Both lists scroll independently beneath their fixed path bars and sticky column headings.

When width is limited, hide **Type** first, then **Modified**. Keep those values in the file details. At 320 × 360 px, leave space in Delivery for the matching item and its new neighbor while the Project source stays in view. Use taller file rows and commands for touch. Interface Studio owns the window title. The direct page also shows a **File bay** heading and an **All interface studies** link.

## Elevation & Depth

Recess each path into its address bar with an inset rim. Keep file rows and numeric values opaque and flat. Lift only the active decision or file details over the shelves. Keep the name editor and the two versions inside the same decision.

## Shapes

Use square file rows and shelf edges. Give command buttons and the name field 4 px corners. The entire file row responds to pointer input. Use a check mark on committed copies in Delivery. Keep focus separate from the check mark and from the leading selection rule.

## Motion & Micro-interaction

Insert the new row and reveal its position before animating. Over 180 ms, the row's check mark moves into place without shifting text or rows. A new selection, copy, Undo, loss of foreground, or a change in the motion setting interrupts the effect. Returning to the window does not replay it. Reduced motion shows the same row, mark, selection, and announcement without movement.

## Voice & Content Strategy

Label the shelves **From** and **To** beside their paths. Use **Filename conflict** only when **Copy** finds a same-name entry. In the decision, distinguish **In Delivery** from **From Project** and label the field **New name in Delivery**. After a copy, show the Delivery name in the status bar and announce both full file paths to assistive technology. Keep the copy's source available through **Delivery details**, even after the operator inspects other files.

## Components

- **File shelves.** Tab reaches one row in each shelf. Up and Down select adjacent files. Home and End select the first and last file. Enter and Space activate the focused row. **Project details** and **Delivery details** show the full name, folder, and file facts for their own selection.
- **Copy.** An unoccupied name copies immediately without changing case or extension. If Delivery contains that name, ignoring case, compare the actual files and ask for a new name. A matching file can be an original or a copy made earlier in the session.
- **Copy As.** Open the name editor with the Project name in the field. Select only the basename. Keep the source extension, regardless of case. Reject an occupied name without changing the command or losing the draft. Do not offer replacement. Enter submits the name. **Cancel** and Escape close only the draft and return focus to the command that opened it. Switching or minimizing windows does not discard the draft.
- **Delivery.** Place the copy immediately after the Delivery row with the same name as its Project source. If no row matches, place it at the top. Keep the real name and its source in the copy's file details. Select the copy in Delivery without changing the selected Project file.
- **Undo last copy.** Remove only the newest remaining copy. Keep both originals and both selections unless the removed row was the Delivery selection. In that case restore the prior Delivery inspection. The command has no global keyboard shortcut, so the name field keeps native text Undo.

## Do's and Don'ts

- Compare the two `Mix.wav` files by looking at `66.7 MB` and `69.2 MB` in the conflict. Keep both rows after the operator copies to a new name.
- Keep the modified dates available when sizes match. The two `Label copy.txt` versions differ by date even though each is `4 KB`.
- Change the Delivery count only after a copy or Undo. Typing, inspecting a row, or canceling an edit does not change the inventory.
