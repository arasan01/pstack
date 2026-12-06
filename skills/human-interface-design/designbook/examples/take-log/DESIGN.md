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

Blackline Ledger describes the [admitted production workbench](experience/index.html). A script supervisor marks what cameras recorded while preserving the take an editor is reviewing. The white screenplay is the work object. Dark, solid shot tools and heavy command words sit around it. Alternate footage appears beside the dialogue and action, where a supervisor can compare intervals without remembering timecodes.

## Colors

Use white screenplay stock against the opaque near-black shot console. Let the action label carry weight before adding color. Red `#ff5146` tabular digits indicate timecode, while the `#ff7470` error message also names invalid input. A take row uses a green fill and a `#396b2a` inset edge for review selection. The red `#962b25` reviewed script line and the green `#28613a` logged line have their own labels. A draft may use a camera-specific ink. None of these colors indicates whether the editor has circled a take. See `@experience/workspace.css`, `@experience/shot.css`, and `@experience/shot.js`.

## Typography

Set commands in bold Arial and keep take records at regular weight. Use 16px Courier New at 1.23 line height on the screenplay, reducing to 12px at the compact breakpoint. Scene headings use weight 700, but dialogue preserves its inline reading order and centered speaker labels. Use tabular numerals in the slate readouts and the take row. The `.shot-submit` field uses 15px Courier New so a typed timecode is a field, not the red status display.

## Layout

At wide widths, `.shot-work` uses a 235px record rail, an 88px Draw rail, and the remaining width for the screenplay. Scenes, Takes, and Coverage share the record rail as compact lists. The stroke lanes remain next to the words. At 740px and below, Draw narrows to 56px and the three record groups move below the screenplay. Lanes narrow from 32px to 24px and `.shot-tube-cap` wraps labels. The line menu changes from four columns to two. In the independent compact replay, the short logged range remained visible, but comparing its end with the reviewed end required scrolling the screenplay or Coverage.

## Elevation & Depth

The black console uses an opaque `linear-gradient(#252525,#090909 65%)` on its default buttons. Pointer press adds a local inset shadow. `.se-dialog` uses a `#090909` fill, `0 10px 30px #000a` shadow, and `#0008` backdrop so the target excerpt remains readable while the command is open. The record rows use dividers rather than elevation.

## Shapes

Default console buttons have 4px corners and a 2px `#e5e5e5` border. Take rows are square with a 36px minimum height. Coverage uses a 2px `#17458a` focus outline at a −7px offset, inside the selection edge. The lining SVG uses straight segments for on camera, zigzags for off camera, diamonds for dirty, and arrowheads at the ends. `paintLine` draws the reviewed lane at 2px against 1.4px for other lanes.

## Motion & Micro-interaction

Shot marks and record selection update with the command, with no authored transition in `@experience/shot.css` or `@experience/workspace.css`. `@experience/project.js` schedules focus restoration on an animation frame; it does not animate the focus cue. The independent visual replay observed no animation on selection or line changes with reduced motion.

## Components

**Lined script.** `.shot-tube-cap` names the slate, take, or camera that owns each lane. The reviewed take goes first when it belongs to the current scene and revision. Only the draft lane is a button for editing endpoints. The footer spells out the review and draft ranges. Keep `Take Starts Here` and `Take Ends Here` next to the selected excerpt. Cancel or draft Undo must not alter recorded coverage.

**Takes and Coverage.** `.shot-list-row` identifies the reviewed take. `.shot-circle` is a separate editorial choice. Take 01 still covers Mara's last line after the operator uses the endpoint commands to set draft Take 02 to Eli's line through the lantern action. Logging the latter is not a request to select it or change which take is circled. Coverage shows other recorded ranges for comparison; it does not arm them for editing.

**Coverage focus.** When Enter opens another slate, keep focus on the activated Coverage row. At 390 × 844 and 1200 × 800, the independent retest confirmed that pressing Enter twice on 12B/01 keeps both focus and selection on 12B/01. The focus ring measured 6.57:1 on the selected fill, 9.08:1 on an ordinary row, and 7.25:1 on hover.

**Production output.** The report uses committed day records. It is not a screenshot of the lined screenplay, and it does not take values from a pending endpoint or timecode draft. Keep the camera, slate, and take identity with the report scope. See `@experience/reports.js`.

## Do's and Don'ts

- Keep the screenplay and its coverage on a shared vertical axis. Do not send coverage to detached cards.
- Keep the record action, review selection, and editorial circle separate.
- Use a full modal only for the contextual command or another separate operation. Do not make the main reading area translucent.
