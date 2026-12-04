---
version: alpha
name: Receipt Library
description: A light, paper-like ledger for identifying receipts and reviewing moves.
colors:
  desk: "#E9E6DB"
  sheet: "#FFFDF6"
  ink: "#202D29"
  muted: "#56665E"
  primary: "#185947"
  tint: "#E6F0E5"
  line: "#D5D7C9"
  rule: "#8B978A"
  amber: "#783C16"
  wash: "#FFF1DA"
  focus: "#25589A"
  masthead: "#163F35"
  on-action: "#FFFFFF"
typography:
  body:
    fontFamily: DM Sans
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.45
  amount:
    fontFamily: IBM Plex Mono
    fontSize: 15px
    fontWeight: 600
spacing:
  row-block: 12px
  row-inline: 8px
  row-gap: 14px
rounded:
  button: 5px
components:
  canvas:
    backgroundColor: "{colors.desk}"
  ledger:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
  row-divider:
    backgroundColor: "{colors.line}"
  masthead:
    backgroundColor: "{colors.masthead}"
    textColor: "{colors.sheet}"
  search-field:
    backgroundColor: "{colors.on-action}"
    textColor: "{colors.ink}"
  field-border:
    backgroundColor: "{colors.rule}"
  keyboard-outline:
    backgroundColor: "{colors.focus}"
  record-metadata:
    textColor: "{colors.muted}"
  primary-action:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-action}"
    rounded: "{rounded.button}"
  selected-record:
    backgroundColor: "{colors.tint}"
    textColor: "{colors.ink}"
  unresolved-result:
    backgroundColor: "{colors.wash}"
    textColor: "{colors.amber}"
---

# Receipt Library

## Overview

The [receipt library](receipt-library.html) uses the visual order of a paper ledger to help someone distinguish records that share a filename. This document governs the light receipt application within the studio. The other studies explore independent visual systems.

## Colors

Place the sheet on the warmer desk surface. Use the deep masthead for identity and the teal accent for the enabled primary action and the leading edge of selection. Pair amber text with the wash surface for an unresolved change or partial result. Preserve the checked state, warning text and keyboard outline when these cues coincide.

## Typography

Lead each record with the merchant. Keep its date and filename immediately below in the muted color. Align amounts to a common trailing edge using tabular numerals. Use a system sans-serif fallback for body text and a monospace fallback for amounts. The masthead uses Instrument Serif with serif fallbacks and scales from 40 to 67 px, with a 42 px narrow-screen title.

## Layout

Let records share one column structure. Keep the row padding and gap defined above on wide layouts. At the narrow breakpoint (480 px or below), reduce the gap to 9 px and remove the paper motif. Preserve the identifying date and amount.

## Elevation & Depth

The sheet casts a shadow at its exterior. A fine bottom rule separates records without making each row appear to float. The confirmation dialog casts a stronger shadow over a dimmed background.

## Shapes

Use the small clipped receipt silhouette in the masthead and beside wide record rows. Use modestly rounded action buttons and a separate outline for keyboard focus.

## Voice & Content Strategy

Name the operation and its scope. A folder badge counts folder members, the listed total sums the filtered results, and the action bar reports checked items. Name the record that stayed behind in a partially successful move.

## Components

Use primary-action for the enabled commit button. Preserve the selected-record fill as focus moves between controls. In review and Expenses, keep the merchant, date and amount in the same reading order used in Inbox.

![Two Juniper receipts in the filtered ledger](../../assets/library/find.webp)

## Do's and Don'ts

Keep the prior successful move available for undo when the new selection contains only read-only records. Avoid letting a repeated filename displace the merchant in the strongest text role. Exercise both conditions with the [receipt walkthrough](../receipt-library.md).
