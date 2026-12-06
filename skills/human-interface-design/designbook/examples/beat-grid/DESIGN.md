---
version: alpha
name: Beat Grid
description: A two-bar drum score with gate, velocity, and playback feedback in the same cells.
colors:
  desk: "#1C1E21"
  console: "#292D31"
  score: "#222528"
  alternate: "#272A2E"
  contact: "#383F45"
  ink: "#EDF0F2"
  quiet: "#B8BFC6"
  fine: "#303438"
  beat-line: "#41484E"
  bar-line: "#626B74"
  rest: "#858F99"
  primary: "#81ABA5"
  anchor: "#EDC594"
  playhead: "#C5D2DC"
  fire: "#F2F5F8"
typography:
  clip:
    fontFamily: system-ui
    fontSize: 15px
    fontWeight: 620
    lineHeight: 1.4
    letterSpacing: "-0.02em"
  instrument:
    fontFamily: system-ui
    fontSize: 13px
    lineHeight: 1.4
  timing:
    fontFamily: ui-monospace
    fontSize: 11px
    lineHeight: 1.4
  position:
    fontFamily: ui-monospace
    fontSize: 12px
    lineHeight: 1.4
  reading:
    fontFamily: ui-monospace
    fontSize: 11px
    lineHeight: 16px
spacing:
  rail: 108px
  narrow-rail: 76px
  ruler: 42px
  row-minimum: 44px
  row-maximum: 82px
  step-minimum: 28px
  narrow-step: 32px
  touch-step: 44px
  baseline: 7px
  note-width: 14px
  playing-line: 2px
  fire-pip: 3px
  tool-height: 30px
rounded:
  tool: 3px
  mode-group: 4px
components:
  workspace:
    backgroundColor: "{colors.desk}"
    textColor: "{colors.ink}"
  clip-name:
    typography: "{typography.clip}"
  instrument-rail:
    backgroundColor: "{colors.console}"
    typography: "{typography.instrument}"
    width: "{spacing.rail}"
  compact-instrument-rail:
    width: "{spacing.narrow-rail}"
  ruler:
    backgroundColor: "{colors.console}"
    textColor: "{colors.quiet}"
    typography: "{typography.timing}"
    height: "{spacing.ruler}"
  position-clock:
    textColor: "{colors.ink}"
    typography: "{typography.position}"
  score:
    backgroundColor: "{colors.score}"
  subdivision-rule:
    backgroundColor: "{colors.fine}"
  alternate-beat:
    backgroundColor: "{colors.alternate}"
  beat-rule:
    backgroundColor: "{colors.beat-line}"
  bar-divider:
    backgroundColor: "{colors.bar-line}"
  step:
    width: "{spacing.step-minimum}"
    height: "{spacing.row-minimum}"
  tall-step:
    height: "{spacing.row-maximum}"
  compact-step:
    width: "{spacing.narrow-step}"
  touch-step:
    width: "{spacing.touch-step}"
    height: "{spacing.row-minimum}"
  note:
    backgroundColor: "{colors.primary}"
    width: "{spacing.note-width}"
  velocity-baseline:
    height: "{spacing.baseline}"
  rest:
    backgroundColor: "{colors.rest}"
  step-contact:
    backgroundColor: "{colors.contact}"
  selection-jump:
    textColor: "{colors.anchor}"
  playhead:
    backgroundColor: "{colors.playhead}"
    width: "{spacing.playing-line}"
  fire-pip:
    backgroundColor: "{colors.fire}"
    width: "{spacing.fire-pip}"
    height: "{spacing.fire-pip}"
  transport-key:
    height: "{spacing.tool-height}"
    rounded: "{rounded.tool}"
  mode-group:
    rounded: "{rounded.mode-group}"
  velocity-reading:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.desk}"
    typography: "{typography.reading}"
---

# Beat Grid

## Overview

In the [Beat Grid window](../index.html#app=beat-grid), a producer adjusts the velocity of one drum hit and listens to it in a two-bar loop. Compare accents on the same row. Each step shows whether the note is on, its velocity if on, and whether it just sounded.

## Colors

Set the score on an opaque charcoal field. Alternate two close values by beat and keep subdivision lines quieter than beat and bar lines. Use muted teal for filled notes, gray for rests, and amber for the edit anchor. The pale playhead and two pale fire pips have different shapes. Neither recolors the note.

## Typography

Set the clip name in system type at 15 px and instrument names at 13 px, or 12 px at narrow widths. Use 11 px monospace for the ruler, swing, and exact velocity. Use 12 px monospace with tabular numbers for the position clock.

## Layout

Use two bars of 16 equal columns and a shared 42 px ruler. Use a 108 px instrument rail, or 76 px at widths up to 740 px. Steps have a 28 px minimum width, 32 px in the narrow layout, and 44 px for a coarse pointer. Keep rows between 44 and 82 px; the narrow layout uses 44 px.

At 320 × 360 px inside the window, put the clip, transport, and edit controls above the ruler. Keep the three opening Hat accents in view together. Only the score scrolls sideways. Pin the instrument and mute controls to its left edge. Use vertical document scroll when rows extend below the window.

## Elevation & Depth

Use one tonal seam between the instrument rail and the score. The rail holds controls and the score holds time. The opaque readout sits above the score only while it has a value to show. Neither the note nor the empty step has a bevel or shadow.

## Shapes

Draw an active note as a 14 px solid bar above a shared baseline 7 px from the bottom of the row. Map velocity 1 to 127 linearly from 4 px to the row height minus 13 px. Draw a rest as a short dash. In Velocity mode, keep the dash visible and show the stored height as a dotted ghost when inspecting a rest. A muted hit has a dashed outline and no dash. Strike through the muted row's M.

Mark the edit anchor with a corner that stays on the last selected step. Draw keyboard focus around the full cell, outside the note. The playhead has a triangular ruler pointer and a narrow line behind the notes.

## Motion & Micro-interaction

Update the bar height directly during a drag. Leave the baseline, column, and neighbors still. Show two pips below a fired note for 84 ms, or until the playhead moves. Do not change the note's height, width, or fill. The playhead advances on the actual onset and jumps at the loop boundary. Reduced motion keeps the same cues and timing, with no eased movement.

When the window becomes inactive or hidden, cancel any unfinished drag and stop playback, including sounding tails. Preserve the playhead, anchor, tempo, and history. Returning to the window does not start the loop or move keyboard focus.

## Voice & Content Strategy

Use **Gate** and **Velocity** for the two edit modes. Name the anchor by instrument and position. Show the exact velocity above its cell on hover, touch, or focus and while adjusting it. Add “rest” when the value is stored but the note is off. If audio is unavailable, point the operator to **Advance playhead**.

## Components

**Ruler.** Use beat numbers with `e`, `&`, and `a` between them. Pair a dim straight tick with an offset onset tick on `e` and `a`. At 58% sixteenth swing, the first step takes 58% of each pair. The offset tick, note center, and playhead share the onset coordinate. Cell boundaries stay on the straight grid.

**Step.** Gate and Velocity apply to all tracks. In either mode, the input target fills the cell and is at least 44 px high. Gate toggles the hit. Velocity adjusts the stored strength without changing the gate or starting playback. A named range provides keyboard adjustment. Releasing a drag commits one history entry if the value changed. Escape cancels the draft. Undo restores the one edited step.

**Transport.** Group return, play, and advance before the position clock. The idle play button has a triangle on a pale face. During playback, it has a square on a teal face. Keep tempo and edit history beside the clock.

**Score navigation.** Activate the clock to show the current playhead. Activate the selected step name to return to the editing target. A bar jump shows the start of the chosen bar. These actions move the view without moving the playhead, changing a note, or creating history. Playback never scrolls the score automatically.

## Do's and Don'ts

Keep programmed velocity readable when the note sounds. Do not cover the note with the fire cue or move velocity into a second row. A rest never fires, even if it stores a high velocity. Play the loop explicitly to listen to the edit.
