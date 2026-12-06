---
version: alpha
name: Blackline Ledger
description: An opaque shot console around a lined screenplay and its local production records.
colors:
  surround: '#050505'
  control-ink: '#ffffff'
  primary: '#ffffff'
  screenplay-ink: '#141414'
  selected-take: '#9ded78'
typography:
  console:
    fontFamily: Arial, sans-serif
    fontSize: 14px
  console-action:
    fontFamily: Arial, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.1
  screenplay:
    fontFamily: "'Courier New', Courier, monospace"
    fontSize: 16px
    lineHeight: 1.23
  tube-label:
    fontFamily: Arial, sans-serif
    fontSize: 9px
    fontWeight: 700
spacing:
  shot-gap: 6px
  compact-shot-gap: 4px
  lane-width: 32px
  compact-lane-width: 24px
rounded:
  console-control: 4px
  take-row: 0px
  dialog: 10px
components:
  screenplay:
    backgroundColor: '{colors.primary}'
    textColor: '{colors.screenplay-ink}'
    typography: '{typography.screenplay}'
  console:
    backgroundColor: '{colors.surround}'
    textColor: '{colors.control-ink}'
    typography: '{typography.console}'
  take-row:
    backgroundColor: '#fcfcfc'
    textColor: '#151515'
    rounded: '{rounded.take-row}'
  reviewed-take-row:
    backgroundColor: '{colors.selected-take}'
    textColor: '#162413'
    rounded: '{rounded.take-row}'
---

# Take Log

## Overview

Blackline Ledger is the theme for Take Log, the [admitted production workbench](experience/index.html). In the Interface Studio Launcher, choose **Film Take Log**. A script supervisor logs what each camera recorded without changing the take under review. The white screenplay sits inside an opaque dark console with bold command labels. Coverage lanes sit beside the dialogue and action so the supervisor can compare ranges without remembering timecodes.

## Colors

Use white screenplay stock against the opaque near-black shot console. Let the action label carry weight before adding color. Red `#ff5146` tabular digits indicate timecode, while the `#ff7470` error message also names invalid input. A take row uses a green fill and a `#396b2a` inset edge for review selection. The red `#962b25` reviewed script line and the green `#28613a` logged line have their own labels. A draft may use a camera-specific ink. None of these colors indicates whether the editor has circled a take. See `@experience/workspace.css`, `@experience/shot.css`, and `@experience/shot.js`.

## Typography

Set commands in bold Arial and keep take records at regular weight. Use 16px Courier New at a line height of 1.23 on the screenplay, reducing the type to 12px at the compact breakpoint. Use weight 700 for scene headings. Keep dialogue in reading order with centered speaker labels. Use tabular numerals in the slate readouts and take row. Use 15px Courier New in `.shot-submit` to distinguish the typed timecode from the red status readout.

## Layout

At wide widths, `.shot-work` uses a 235px record rail and an 88px Draw rail. The screenplay takes the remaining width, with stroke lanes beside the text. Scenes, Takes, and Coverage share the record rail as compact lists. At 740px and below, Draw narrows to 56px and the three record groups move below the screenplay. Lanes narrow from 32px to 24px, `.shot-tube-cap` wraps its labels, and the line menu changes from four columns to two. In the independent compact replay, the shorter logged range remained visible. Comparing where it ended with the end of the reviewed range required scrolling the screenplay or Coverage.

## Elevation & Depth

The black console uses an opaque `linear-gradient(#252525,#090909 65%)` on its default buttons. Pointer press adds a local inset shadow. `.se-dialog` uses a `#090909` fill, `0 10px 30px #000a` shadow, and `#0008` backdrop so the target excerpt remains readable while the command is open. The record rows use dividers rather than elevation.

## Shapes

Default console buttons have 4px corners and a 2px `#e5e5e5` border. Take rows are square with a 36px minimum height. Coverage uses a 2px `#17458a` focus outline at a −7px offset, inside the selection edge. The lining SVG uses straight segments for on camera, zigzags for off camera, diamonds for dirty, and arrowheads at the ends. `paintLine` draws the reviewed lane at 2px against 1.4px for other lanes.

## Motion & Micro-interaction

Shot marks and record selection update with the command, with no authored transition in `@experience/shot.css` or `@experience/workspace.css`. `@experience/project.js` schedules focus restoration on an animation frame; it does not animate the focus cue. The independent visual replay observed no animation on selection or line changes with reduced motion.

## Components

**Lined script.** `.shot-tube-cap` identifies the slate, take, or camera for each lane. Show the reviewed take first when it belongs to the current scene and revision. Use only the draft lane as a button for editing endpoints. The footer lists the review and draft ranges. Keep `Take Starts Here` and `Take Ends Here` next to the selected excerpt. Cancel or Undo in the draft must leave recorded coverage unchanged.

**Takes and Coverage.** `.shot-list-row` identifies the reviewed take. `.shot-circle` marks a separate editorial choice. In the fixture, Take 01 still covers Mara's last line after you set draft Take 02 to run from Eli's line through the lantern action. Logging Take 02 does not select it for review or change which take is circled. Coverage shows other recorded ranges for comparison without arming them for editing.

**Coverage focus.** When you press Enter on a Coverage row for another slate, keep focus on that row after the slate opens. At 390 × 844 and 1200 × 800, an independent retest pressed Enter twice on 12B/01 and confirmed that focus and selection stayed on 12B/01. The focus ring measured 6.57:1 on the selected fill, 9.08:1 on an ordinary row, and 7.25:1 on hover.

**Production output.** Generate the report from committed day records rather than capturing the lined screenplay. Do not include a pending endpoint or timecode draft. Keep the camera, slate, and take identity with the report scope. See `@experience/reports.js`.

## Do's and Don'ts

- Keep the screenplay and its coverage on a shared vertical axis. Do not send coverage to detached cards.
- Keep the record action, review selection, and editorial circle separate.
- Use a full modal only for the contextual command or another separate operation. Do not make the main reading area translucent.
