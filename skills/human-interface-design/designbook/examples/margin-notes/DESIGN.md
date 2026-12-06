---
version: alpha
name: Margin notes
description: A document window with a find dock and corrections beside the text they change.
colors:
  desk: '#EDECE8'
  dock: '#F4F4F0'
  paper: '#FFFEFA'
  ink: '#252622'
  muted: '#595D53'
  rule: '#D5D5CC'
  edge: '#83877C'
  primary: '#245777'
  action-label: '#FFFFFF'
  focus: '#0075CE'
  match: '#F2EDD8'
  selected: '#F7DFA0'
  proof-ink: '#745520'
  confirmed: '#365C44'
  deletion: '#803C36'
  editorial: '#EFF1EB'
typography:
  interface:
    fontFamily: system-ui, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.35
  field:
    fontFamily: system-ui, sans-serif
    fontSize: 16px
    fontWeight: 400
  title:
    fontFamily: Georgia, serif
    fontSize: 44px
    fontWeight: 400
    lineHeight: 1.12
    letterSpacing: '-0.04em'
  manuscript:
    fontFamily: Georgia, serif
    fontSize: 19px
    lineHeight: 1.56
  manuscript-narrow:
    fontFamily: Georgia, serif
    fontSize: 18px
    lineHeight: 1.56
  comparison:
    fontFamily: Georgia, serif
    fontSize: 16px
    lineHeight: 1.3
  line-reference:
    fontFamily: ui-monospace, Menlo, monospace
    fontSize: 11px
    fontWeight: 600
    lineHeight: 1.3
spacing:
  reading-width: 690px
  desktop-target: 36px
  narrow-target: 44px
  dock-narrow: 136px
  focus-width: 2px
rounded:
  control: 5px
  editorial-marker: 3px
components:
  standalone-strip:
    backgroundColor: '{colors.desk}'
  command-dock:
    backgroundColor: '{colors.dock}'
    typography: '{typography.interface}'
  dock-divider:
    backgroundColor: '{colors.rule}'
  query-label:
    textColor: '{colors.muted}'
  field:
    backgroundColor: '{colors.action-label}'
    textColor: '{colors.ink}'
    rounded: '{rounded.control}'
    typography: '{typography.field}'
  input-outline:
    backgroundColor: '{colors.edge}'
  paper:
    backgroundColor: '{colors.paper}'
  manuscript:
    textColor: '{colors.ink}'
    typography: '{typography.manuscript}'
    width: '{spacing.reading-width}'
  document-title:
    typography: '{typography.title}'
  match:
    backgroundColor: '{colors.match}'
  selected-match:
    backgroundColor: '{colors.selected}'
  proof-leader:
    backgroundColor: '{colors.proof-ink}'
  line-reference:
    textColor: '{colors.muted}'
    typography: '{typography.line-reference}'
  correction-removal:
    textColor: '{colors.deletion}'
    typography: '{typography.comparison}'
  correction-insertion:
    textColor: '{colors.confirmed}'
    typography: '{typography.comparison}'
  editorial-marker:
    backgroundColor: '{colors.editorial}'
    textColor: '{colors.muted}'
    rounded: '{rounded.editorial-marker}'
  primary-action:
    backgroundColor: '{colors.primary}'
    textColor: '{colors.action-label}'
    rounded: '{rounded.control}'
  focus-ring:
    backgroundColor: '{colors.focus}'
    width: '{spacing.focus-width}'
---

# Margin notes

## Overview

[Margin notes](../index.html#app=margin-notes) is a document window for an editor reviewing repeated wording. It opens on the manuscript, without a query or pending correction. The [reference workflow](https://support.apple.com/guide/pages/find-and-replace-text-tan72486d0d/mac) distinguishes opening Find, selecting a match, replacing it, and moving to the next one. Margin notes places the comparison on the paper rather than in a floating search window.

## Colors

Use a matte gray dock above warm white paper. A pale sand fill marks other matches. The current match has a deeper yellow fill and a solid underline. An applied change uses a green underline or, for a deletion, a green cut mark. The editorial marker is neutral so it does not look like a search result. Keep focus on a separate blue outline, and reserve solid blue for the current commit command.

## Typography

Set the manuscript in Georgia at 19 px, or 18 px at narrow widths. Use Georgia for the document title and both sides of a correction. Use system sans serif for the filename and commands, and monospace for line references and the match count.

## Layout

Place the filename and commands in one bar. **Find** opens the search rows below it. Put the fields beside each other when space allows. At 780 px and below, use two rows with 44 px controls. At 320 × 360 px, budget 136 px for the open dock and leave 224 px for the paper. Use one vertical viewport in the document window. Keep the dock at the top from 340 px of window height. Below that height, let the dock scroll with the paper.

Center the reading column and cap it at 690 px. Place the comparison immediately below the last visual line of the selected text at every width. Reserve its space in the manuscript rather than cover the next line. Keep **Replace** in the dock, not in a second button on the paper. The standalone view adds a link back to Interface Studio. The embedded view has no duplicate app title or outer page frame.

## Elevation & Depth

Separate the dock and paper with a single rule. The manuscript, editorial note, and comparison are opaque and flat. Do not add an overlay or simulated paper edge.

## Shapes

Use a 5 px radius for buttons and inputs. Connect the comparison rule to the actual marked range with a fine elbow. Show the editorial note as a small numbered square. At narrow widths, keep the square small and give the button a 44 px pointer area.

## Motion & Micro-interaction

Switch the mark and its comparison together. If the marked line and comparison fit in the viewport, do not scroll. If not, move only as far as needed. A 150 ms scroll can stop on new input. Deepen the new mark for 180 ms. A resize follows the selected line only if its proof was visible before the resize.

With reduced motion, reveal the comparison immediately and omit the pulse. When the window goes to the background or becomes hidden, stop ongoing animation. Do not change the manuscript, draft, selection, or undo record. Returning to the window does not restore an old keyboard focus target.

## Voice & Content Strategy

Use the match ordinal in the dock and the logical line at the comparison. Label an empty replacement **Delete** and an identical replacement **No change**. After a commit, label the local comparison **Applied**. Show the affected logical line in the undo control's accessible name.

## Components

**Find dock.** Command-F or Ctrl-F opens **Find**. Enter and Shift+Enter in the search field move forward and backward. Enter in the replacement field uses the same enabled state as **Replace**. Closing the dock discards the pending query and proposal, not committed text.

**Comparison.** Strike the old text and underline the inserted text. Wrap long values without shortening them. If the comparison exceeds its reading area, let the values scroll while the dock remains accessible. Apply only the selected range and keep its mark until the editor chooses another match or closes the dock.

**Editorial note.** The numbered marker follows the original annotated range through partial edits. Remove the marker if an edit replaces or deletes the entire range. Undoing a replacement restores its original anchor. Canceling direct edits leaves the anchor unchanged. Opening the note does not change the search selection or draft.

**Edit text.** Direct editing uses its own draft and command bar. **Save text** updates the manuscript. **Cancel** discards the draft. Do not show search or replacement commands alongside these actions.

## Do's and Don'ts

- Advance only on an explicit navigation command. Never let a repeated Enter replace an unseen match.
- For the same search, do not offer an inserted copy of the search term as a new target.
- On immediate undo, return to the restored text. If the editor has selected another match, keep that match and the current reading position.
- Do not turn the manuscript into a list of results or put a floating panel over the selected text.
