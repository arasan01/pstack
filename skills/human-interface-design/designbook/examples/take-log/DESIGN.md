---
version: alpha
name: Take log
description: A script and camera ledger for marking, recording, and reviewing pickups on set.
colors:
  primary: '#245B48'
  primary-hover: '#1D493A'
  on-primary: '#FFFFFF'
  paper: '#FDFBF3'
  ink: '#202620'
  muted: '#505951'
  take-stock: '#FAF6EB'
  desk: '#F2F3EF'
  mat: '#E6E8E3'
  sheet-edge: '#B8BEB4'
  selection: '#E5EBE2'
  draft-field: '#FFFFFF'
  invalid-field: '#FFF4F1'
  review: '#3A4145'
  editorial: '#92352A'
  focus: '#28578B'
typography:
  manuscript:
    fontFamily: Courier New
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.4
  manuscript-compact:
    fontFamily: Courier New
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.3
  clip-index:
    fontFamily: ui-monospace, SFMono-Regular, Consolas, monospace
    fontSize: 11px
    fontWeight: 600
    lineHeight: 1.35
  field-label:
    fontFamily: system-ui
    fontSize: 12px
    fontWeight: 550
  submit:
    fontFamily: system-ui
    fontSize: 14px
    fontWeight: 650
spacing:
  coverage-track: 62px
  coverage-track-compact: 44px
  take-target: 48px
  control-target: 44px
  workspace-inset: 12px
  workspace-inset-compact: 8px
rounded:
  field: 3px
  position-editor: 4px
components:
  manuscript:
    backgroundColor: '{colors.paper}'
    textColor: '{colors.ink}'
    typography: '{typography.manuscript}'
  compact-manuscript:
    typography: '{typography.manuscript-compact}'
  manuscript-mat:
    backgroundColor: '{colors.mat}'
    padding: '{spacing.workspace-inset}'
  compact-manuscript-mat:
    padding: '{spacing.workspace-inset-compact}'
  desk:
    backgroundColor: '{colors.desk}'
  pickup-line:
    backgroundColor: '{colors.selection}'
    textColor: '{colors.ink}'
  coverage-track:
    width: '{spacing.coverage-track}'
  compact-coverage-track:
    width: '{spacing.coverage-track-compact}'
  draft-index:
    textColor: '{colors.primary}'
    typography: '{typography.clip-index}'
  recorded-index:
    textColor: '{colors.review}'
    typography: '{typography.clip-index}'
  take-log:
    backgroundColor: '{colors.take-stock}'
    textColor: '{colors.ink}'
  position-editor:
    backgroundColor: '{colors.paper}'
    textColor: '{colors.ink}'
    rounded: '{rounded.position-editor}'
  take-number:
    height: '{spacing.take-target}'
  editorial-circle:
    textColor: '{colors.editorial}'
  field:
    backgroundColor: '{colors.draft-field}'
    textColor: '{colors.ink}'
    height: '{spacing.control-target}'
    rounded: '{rounded.field}'
  invalid-timecode:
    backgroundColor: '{colors.invalid-field}'
    textColor: '{colors.ink}'
  field-label:
    typography: '{typography.field-label}'
  log-take:
    backgroundColor: '{colors.primary}'
    textColor: '{colors.on-primary}'
    height: '{spacing.take-target}'
    rounded: '{rounded.field}'
    typography: '{typography.submit}'
---

# Take log

## Overview

Open [Take log in Interface Studio](../index.html#app=take-log). A script supervisor marks a pickup, logs the camera clip with a continuity note, and circles a take for editorial. The manuscript keeps the position of each beat fixed so the supervisor can compare two ranges against the same dialogue.

## Colors

Use pale paper for the manuscript and warm stock for the ledger. Draw the left rail and **Log take** in deep green. Draw the right rail in charcoal. Use pale green for the selected beat and the take selected for review. Reserve red for the editorial circle and timecode errors, and blue for keyboard focus. Keep a dashed border on invalid timecode in forced colors.

## Typography

Set action and dialogue in Courier New at 14 to 17 px. Use 13 px at app widths of 420 CSS pixels and below. Center speaker names and align speech to the left within its dialogue column. Use system monospace for camera and clip indexes and timecode. Use system sans serif for commands and continuity notes.

## Layout

Above 680 CSS pixels, place the manuscript beside the camera log. Keep the camera log at least 304 px wide. At 680 px and below, place it after the manuscript in the same vertical scroll area. Keep timecode and clip side by side when they fit. The ledger stays below the entry form in both layouts.

Keep the left and right rails on opposite sides of the same beat grid. The rail header stays in view while the beats scroll. Repeat full rail identities in the footer. **Camera log** and **Script** focus their destination headings without changing the address. Interface Studio owns the window title and controls. The [standalone page](../take-log.html) keeps its gallery link.

## Elevation & Depth

Give the manuscript a thin edge against the mat. Keep script and ledger text on opaque stock. The position editor has a shallow shadow so it reads as a layer over the manuscript. The manuscript does not resemble a mounted clipboard.

## Shapes

Use straight sheet and ledger edges, with small corner radii on fields and commands. Draw the editorial circle only around the take number. Use a visible border for the selected review row and a separate outline for keyboard focus.

## Motion & Micro-interaction

Apply an endpoint on its beat without moving the dialogue. Briefly strengthen the ink at that beat. On **Log take**, the left stroke becomes solid in place, and a short rule crosses the matching ledger row. The right stroke stays where it was. Reducing motion removes those effects without changing the result.

Close the position editor and cancel motion when the window goes behind another window or is hidden. Keep its draft, review, record order, and editorial choice. Return control to the shell on activation. Do not open the editor or take focus on restore.

## Voice & Content Strategy

Name each visible rail with its camera and its role. Include the clip when available. In the position editor, show the camera, slate, draft or take, beat number, and full excerpt. Identify recorded positions as **Read only**. In the range readback, show a single-beat range once. If timecode is invalid, show the valid frame range beside the field and keep the entered value.

## Components

**Manuscript.** Draw a straight segment for on-camera coverage and a zigzag for off-camera coverage. Keep the draft dashed, with a diamond at the start and an open square at the end. Keep recordings solid, with a round start and a filled end bar. The caps sit on opposite edges of a beat even when both endpoints fall on that beat. Keep these distinctions in forced colors. A faint dotted guide on an eligible left position indicates that the draft does not cover it yet.

**Position editor.** Select the left rail or its dialogue before choosing **Start here** or **End here**. If an endpoint crosses the other, both land on the selected beat. The editor opens beside the beat without changing the range or moving surrounding rows. Let long excerpts wrap and scroll in the editor. **Cancel**, Escape, and a second press on the same target close the editor and restore focus to the target. Recorded rails accept a press only where a recorded segment exists. Their editor offers **Close**, not endpoint commands.

**Camera log.** Only **Log take** adds a ledger row. A rejected timecode returns focus to **TC in** without changing the draft, review, or circle. An accepted take stays on the left rail until **Next draft**. Keep the same reviewed recording on the right, even if it belongs to an older take. **Hide review** and **Show review** change the right rail's visibility without changing the selected recording. Logging does not override a hidden review.

**Take ledger.** Sort new takes first. Keep their clip, timecode, continuity note, and recorded range. Select the clip to show that take on the right. Select the take number to set or clear the editorial circle. **Undo circle** restores the previous editorial choice and brings its target into view. Changing the circle does not alter either rail or the ledger order.

## Do's and Don'ts

- Keep the slate, camera, and range next to the work they describe.
- Do not use color alone to distinguish a draft, a recording, a focused control, or an editorial choice.
- Do not start the next draft or switch the reviewed take as a side effect of logging.
