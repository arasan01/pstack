---
version: alpha
name: Caption Relay
description: A subtitle editor that distinguishes the selected cue from the subtitle on the current picture.
colors:
  workspace: '#202020'
  field: '#1b1b1b'
  raised: '#303030'
  button: '#474747'
  border: '#565656'
  text: '#eeeeee'
  secondary: '#c6c6c6'
  focus: '#9cceff'
  primary: '#105382'
  on-frame: '#7ce0d5'
  picture-caption: '#ffffff'
  caption-stroke: '#080808'
typography:
  workspace:
    fontFamily: 'Segoe UI'
    fontSize: 13px
    fontWeight: 400
  cue-row:
    fontSize: 12px
  frame-clock:
    fontSize: 11px
  picture-caption:
    fontSize: 18px
    fontWeight: 700
    lineHeight: 1.15
rounded:
  transport: 3px
spacing:
  on-frame-mark: 3px
components:
  editable-field:
    backgroundColor: '{colors.field}'
    textColor: '{colors.text}'
  selected-cue:
    backgroundColor: '{colors.primary}'
    textColor: '{colors.picture-caption}'
    typography: '{typography.cue-row}'
  on-frame-row-mark:
    backgroundColor: '{colors.on-frame}'
    width: '{spacing.on-frame-mark}'
  picture-caption:
    textColor: '{colors.picture-caption}'
    typography: '{typography.picture-caption}'
  transport:
    backgroundColor: '{colors.button}'
    textColor: '{colors.text}'
    rounded: '{rounded.transport}'
---

# Caption Relay

Use a silver cue grid and light fields by default, or charcoal surfaces in dark mode. Keep the selected cue blue and the on-frame mark teal. The picture, caption and waveform retain their original contrast in both modes.

## Overview

[Subtitle Fit](./index.html) gives a subtitle editor a cue grid, editable fields, picture, and waveform. [Subtitle Edit's audio visualizer](https://github.com/SubtitleEdit/subtitleedit/blob/v5.4.0/docs/features/audio-visualizer.md) informs the timing workspace. On the dark interface, blue identifies the edit target and mint identifies the cue on the current picture.

## Colors

Fill the selected edit row with blue. Use mint for the row or waveform cue on the current picture, not for edit selection. Draw captions in white with a 4 px dark stroke behind the fill and a local text shadow. Keep the focus outline lighter than the selected row fill and independent of the mint playback mark. Use 18 px captions at 650 px and below. In wider layouts, use `clamp(16px, 2.25vw, 30px)`.

## Typography

Use 13 px system text for controls, 12 px for cue rows, and 11 px for the frame clock. Use tabular numbers in time fields so changing digits do not shift the columns. Keep picture typography separate from the cue grid's text and preserve line breaks in the caption.

## Layout

Keep document tabs, editable selection and independent picture stepping. Give cue text, the waveform and the time ruler separate vertical lanes so a loud transient cannot cover a word or duration. At 480 px keep the lanes aligned while stepping across F095–096 or dragging a boundary.

Keep the edit fields with the cue grid. Keep the picture clock and frame controls with the picture. Use the waveform to show cue timing. Use the selected row to show which cue receives text input. At 650 px and below, stack the work regions and keep the picture transport next to the picture.
Long cue lists scroll inside the grid so they do not push the picture or waveform down the page.

Use the same gaps between work regions in both layouts. Align the picture and cue grid at the top of the split view. Give the editor, transport, and waveform controls equal inner gutters. Align the top of the text area with Show and its bottom with Duration. Right-align the timing column headings and values. Keep related waveform controls together when the toolbar wraps.

## Elevation & Depth

Keep the editing fields and waveform opaque. Reserve text shadow for the caption on live imagery. Do not use translucent cards over the picture to display editing state.

## Shapes

A solid row fill marks selection. The 3 px inset bar at the start of the on-frame row marks playback. When the selected cue is also on the current frame, show both marks on that row. Keep the frame clock and caption visible as separate cues.

## Motion & Micro-interaction

Update the caption for the presented frame. Do not fade a caption past its Out point or carry it across a gap. Scrubbing or stepping the picture never reassigns the text fields. Reduced motion does not suppress deliberate playback or one-frame navigation.

## Components

- **Cue grid.** The text fields edit the selected cue. Its row keeps the blue fill as the picture moves. If a cue is on the current frame, mark its row independently.
- **Picture and transport.** In Last Ferry, cue 2 can remain selected at F095 with an empty picture caption. One frame forward, F096 shows cue 3, **[Latch clicks]**, without selecting it. One frame back clears the caption again.

## Do's and Don'ts

- Keep edit selection, the frame clock, and the caption independently legible.
- Do not display the selected row's text over a frame where that cue is absent.
