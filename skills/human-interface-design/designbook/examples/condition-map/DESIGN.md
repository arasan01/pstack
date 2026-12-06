---
version: alpha
name: Condition Map
description: A photograph-first workspace for placing and reviewing condition marks on a ceramic specimen.
colors:
  primary: "#605033"
  on-primary: "#FFFFFF"
  desk: "#F7F5EF"
  paper: "#FFFFFF"
  ink: "#212529"
  muted: "#54595C"
  bronze: "#917E57"
  photo-bed: "#E4E3E0"
  mat-light: "#EFEDE8"
  lens-unrecorded: "#FFFFFFE0"
  lens-recorded: "#212529E6"
typography:
  record-title:
    fontFamily: system-ui
    fontSize: 15px
    fontWeight: 650
    lineHeight: 20px
  recorded-note:
    fontFamily: system-ui
    fontSize: 14px
    fontWeight: 400
    lineHeight: 19px
  compact-control:
    fontFamily: system-ui
    fontSize: 13px
    fontWeight: 550
    lineHeight: 18px
  site-label:
    fontFamily: system-ui
    fontSize: 13px
    fontWeight: 650
    lineHeight: 20px
  calibration-readout:
    fontFamily: ui-monospace
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.4
  field-label:
    fontFamily: system-ui
    fontSize: 12px
    fontWeight: 650
    lineHeight: 20px
  field-input:
    fontFamily: system-ui
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
spacing:
  command-height: 32px
  touch-target: 44px
  field-height: 40px
rounded:
  register: 0px
  control: 0px
components:
  photograph-bed:
    backgroundColor: "{colors.photo-bed}"
  photograph-mat-light:
    backgroundColor: "{colors.mat-light}"
  unrecorded-lens:
    backgroundColor: "{colors.lens-unrecorded}"
    textColor: "{colors.ink}"
  recorded-lens:
    backgroundColor: "{colors.lens-recorded}"
    textColor: "{colors.paper}"
  practice-notice:
    textColor: "{colors.muted}"
  source-readout:
    textColor: "{colors.ink}"
    typography: "{typography.calibration-readout}"
  command:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    typography: "{typography.compact-control}"
    height: "{spacing.command-height}"
  touch-command:
    height: "{spacing.touch-target}"
  observation-form:
    backgroundColor: "{colors.desk}"
  field-label:
    textColor: "{colors.ink}"
    typography: "{typography.field-label}"
  condition-select:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.field-input}"
    rounded: "{rounded.control}"
    height: "{spacing.field-height}"
  saved-part-name:
    textColor: "{colors.ink}"
    typography: "{typography.record-title}"
  saved-note:
    textColor: "{colors.ink}"
    typography: "{typography.recorded-note}"
  record-action:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.compact-control}"
    height: "{spacing.field-height}"
  register-entry:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.register}"
    typography: "{typography.site-label}"
  selected-entry:
    backgroundColor: "{colors.desk}"
    textColor: "{colors.ink}"
    rounded: "{rounded.register}"
  undo-target-tab:
    backgroundColor: "{colors.bronze}"
---

# Condition Map

## Overview

A conservator uses [Condition Map](../index.html#app=condition-map) to place a condition mark on the side elevation, check the point in a close-up, and record what the photograph shows. The original photograph is the main work area. Numbered marks and the site register share one selection.

## Colors

Use white and gray for the photography workspace. Reserve dark bronze for **Review point**, **Record observation**, and the selection rule. The Undo target has a small bronze tab in the register. Use `#235C9F` for keyboard focus on white and `#B5D9FF` over the photograph.

## Typography

Use the system sans serif throughout. Use monospaced numbers for the accession, site numbers, and source-image coordinates. Set the saved note as reading text. The form uses 16 px field text.

## Layout

Start with the full side elevation and no close-up, reading panel, or editor. Keep the origin and coordinates visible when the close-up opens. Keep a short list of site names beneath the photograph so another site is one action away. Open the comparison panel at the right when space permits. At narrow sizes, place the panel in the margin beside the photograph or below the commands when the window is too small.

At the 320 × 360 CSS px desktop floor, give the original photograph precedence over the comparison and editing controls. Use the app's vertical scroll for content that does not fit. **Read full note** replaces the comparison crop with a full-width note and keeps its site name, condition, and saved coordinates. Let the app scroll instead of confining the note to a small internal scroller. **Back to close-up** restores the crop. Do not repeat the Shell title in the work area. Keep the accession and practice notice.

In **Review point**, reserve height for the classification, one-line note field, and commit commands before sizing the photograph. Keep the draft mark and its close-up beside each other. On a wide window, align the fields and commands on one row. At compact widths, place the commands immediately below the fields. The note field scrolls if the text wraps. It still accepts up to 140 characters.

## Elevation & Depth

Set the photograph into a neutral mat. Light the mat's upper-right edge and place a shallow shadow behind the print. Do not change the color, opacity, or contrast of any source image. The selected pin may use a translucent face over the print. Keep the rest of the print undimmed. Use opaque pin faces in high contrast or reduced transparency.

## Shapes

Use a numbered circle for an unrecorded site, a diamond for a saved mark, and a dashed square for a draft. Use a separate solid bracket for the selected site. If a draft moves away from the saved point, leave a small diamond at the saved point. The rectangular frame shows the area in the close-up, not the extent of damage.

## Motion & Micro-interaction

Move the mark with the pointer during placement. Move the crop and its frame with the pointer during a pan. Switch to the settled crop when the user selects a different site so intervening parts never appear under the new label. On **Recenter**, move the crop over 150 ms. Hide the crosshair and show a dashed frame during that move. Reduced motion skips the move. Restore the settled frame and crosshair at the destination.

The selected pin's shadow changes on contact. The dashed bracket, not the shadow, identifies a draft. If the window loses foreground status or becomes hidden, cancel the unfinished pointer gesture and release capture. Keep records, selection, finished pans and drafts, and Undo.

## Voice & Content Strategy

Use part names and classifications, not severity colors. Name the record that **Undo** will change even when the user is on another site. The values are coordinates in the 600 × 881 px source photograph. Do not infer physical measurements, geometry, or unseen surfaces from the side elevation.

## Components

Use **Add mark** or **Edit mark** to place a draft point on the original. Support a click, drag, or arrow keys. **Review point** opens a crop at the draft coordinate and exposes the condition and note fields. **Move point** returns to placement without dropping the fields. **Discard draft** restores the saved or default point. Recording places the saved diamond at the reviewed coordinates.

The close-up and comparison crop come from the same source. A frame of about 112 × 80 source pixels distinguishes the Rim lip and Collar ridge. At the photograph's edge, move the crop inward without moving the point. Panning the close-up changes the view only. The comparison always uses the saved position and note, not the draft or pan.

The photograph and register select the same site. Give a marker a larger target than its artwork. Where targets meet, use the nearest marker so one target cannot cover another marker's center. Keep the register as the alternate selection path.

## Do's and Don'ts

- Keep the comparison crop independent of the active pan.
- On Undo, keep the current selection and pan. Return keyboard focus to the current site's register button, not the site Undo changed.
- Distinguish selection, draft position, recorded position, Undo target, and focus without relying on color alone.
