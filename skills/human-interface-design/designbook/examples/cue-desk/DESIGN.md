---
version: alpha
name: Cue desk
description: A rehearsal switcher with two matched monitors and a mechanical Take key.
colors:
  shell: "#0E0E10"
  panel: "#1B1B20"
  socket: "#111115"
  screen: "#08080A"
  ink: "#F7F7F8"
  muted: "#BCBAC5"
  preview: "#E0CFFC"
  staged: "#262133"
  tallyPlate: "#232329"
  programMark: "#FF9E9C"
  primary: "#762EE0"
  keyInk: "#FFFFFF"
  keyPressed: "#451093"
  disabledFace: "#292931"
typography:
  body:
    fontFamily: system-ui
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.4
  shotName:
    fontFamily: system-ui
    fontSize: 14px
    fontWeight: 650
    lineHeight: 1.2
  busLabel:
    fontFamily: "ui-monospace, monospace"
    fontSize: 12px
    fontWeight: 650
    lineHeight: 1.2
    letterSpacing: 0.03em
  takeLabel:
    fontFamily: system-ui
    fontSize: 14px
    fontWeight: 650
    lineHeight: 1.4
rounded:
  keyFace: 2px
  keySocket: 4px
  busLabel: 2px
  input: 4px
  thumbnail: 2px
spacing:
  monitorGap: 12px
  compactMonitorGap: 8px
  monitorRim: 7px
  programLens: 11px
  previewCorner: 15px
  programRail: 4px
  busLabelWidth: 86px
  busLabelMinimum: 24px
  transitionColumn: 152px
  transitionTarget: 44px
  inputGap: 4px
  inputMinimum: 56px
  historyMinimum: 44px
  takeWidth: 96px
  takeMinimum: 44px
  keyTravel: 3px
  focusWidth: 2px
components:
  canvas:
    backgroundColor: "{colors.shell}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
  monitor:
    backgroundColor: "{colors.screen}"
  monitor-frame:
    padding: "{spacing.monitorRim}"
  shot-name:
    textColor: "{colors.ink}"
    typography: "{typography.shotName}"
  preview-label:
    textColor: "{colors.preview}"
    rounded: "{rounded.busLabel}"
    width: "{spacing.busLabelWidth}"
    height: "{spacing.busLabelMinimum}"
    typography: "{typography.busLabel}"
  program-source-mark:
    textColor: "{colors.programMark}"
  program-tally:
    backgroundColor: "{colors.tallyPlate}"
    textColor: "{colors.keyInk}"
    rounded: "{rounded.busLabel}"
    width: "{spacing.busLabelWidth}"
    height: "{spacing.busLabelMinimum}"
    typography: "{typography.busLabel}"
  program-lens:
    width: "{spacing.programLens}"
    height: "{spacing.programLens}"
  transition-column:
    backgroundColor: "{colors.panel}"
    width: "{spacing.transitionColumn}"
  transition-method:
    backgroundColor: "{colors.socket}"
    height: "{spacing.transitionTarget}"
  input-key:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.input}"
  selected-input:
    backgroundColor: "{colors.staged}"
  thumbnail:
    rounded: "{rounded.thumbnail}"
  take-socket:
    backgroundColor: "{colors.socket}"
    rounded: "{rounded.keySocket}"
    width: "{spacing.takeWidth}"
    height: "{spacing.takeMinimum}"
  take-face:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.keyInk}"
    rounded: "{rounded.keyFace}"
    typography: "{typography.takeLabel}"
  take-face-pressed:
    backgroundColor: "{colors.keyPressed}"
    textColor: "{colors.keyInk}"
  take-face-disabled:
    backgroundColor: "{colors.disabledFace}"
    textColor: "{colors.muted}"
---

# Cue desk

## Overview

[Open Cue desk in Interface Studio](../index.html#app=cue-desk). A vision mixer compares Preview with the shot on Program. Only **Take** sends a shot. The old Program shot returns to Preview after each take, but it cannot go on air again without a new cue. The study uses archive stills and has no live switcher connection. Its layout follows the [vMix input and monitor arrangement](https://www.vmix.com/help28/GettingStarted.html); the guard on the returned shot is specific to this desk.

## Colors

Keep the shell near black. Set the input bank and Take rail one neutral step above it. Use `#35353E` for panel borders and `#6E6E77` for the resting Preview route and tally plate border. Use violet for the Take cap and pale violet for Preview marks. Reserve red for the Program lens, Program output rail and port, and the input on Program. Use a separate 2 px outline in `#FFF1A8` for keyboard focus.

## Typography

Set both monitor names in the same `14px` system type. Use `12px` monospace for bus labels and input numbers. Use `10px` monospace for source tallies and cut ordinals. Keep the serif face inside graphic sources, where it belongs to the picture.

## Layout

Place Preview on the left and Program on the right. Align the top and bottom edges of the equal `16:9` pictures. At widths over `760px`, put the `152px` transition column between them, with Cut and Fade above Take. At `760px` and below, reduce the monitor gap from `12px` to `8px` and move the transition controls directly below the seam. Keep both pictures side by side, including at `320px`.

Use the Studio window title instead of a second masthead. Omit the gallery and credits links inside the window. Keep both on the standalone page. In the window, use the full viewport with `8px` side insets. At `320 × 360px`, keep the paired monitors and Take visible while the input bank and cut history scroll. Pin the comparison and Take when the space below them fits the tallest input row or a `44px` history target, whichever is larger, plus `4px` on both sides of the focus outline. Otherwise scroll the entire work area.

Keep **Arm** beside the Preview label and outside the picture. Reserve its caption space when unavailable so neither picture jumps. Put the input number and shot name beneath Take. Draw the resting line from the Preview port to Take. Leave the Program port unconnected until a take. Keep the Take target at least `96px` wide and `44px` high. The method and Arm targets are at least `44px` high.

Align both bus labels in the same `44px` caption row and both shot names in the row beneath it. Give each label at least `86px` so the Program lens, text, and padding fit. At `290px` and below, move Arm below the Preview label and reserve an empty row opposite it in the Program caption. The Arm hit area remains at least `44px` wide and high.

Show the six numbered picture keys in one row. At `760px` and below, wrap to two rows of three without reordering. Keep each key at least `56px` high with `4px` gaps. Use native radios for arrow-key selection. Put the latest four take records in a quieter strip below the bank. Each history button has a `44px` minimum height.

## Elevation & Depth

Recess Preview with a shadow on the upper inside edge and a light lower lip. Use the same 7 px frame padding on both monitors. Put a small reflection on the 11 px Program lens, above and outside the picture. Keep reflections off both pictures and keep the input keys and recent cuts flat.

Use `#A779F0` for the Take cap bevel and `#331061` for the lower edge. On contact, darken the cap and lower it 3 px. Shorten the 4 px lower edge to 1 px without moving the hit area or the focus outline. When Take is unavailable, remove the lower edge.

## Shapes

Keep the picture edges square. Mark Preview with four `15px` corners and a square. The square is filled when armed and hollow otherwise. Show **Arm** only beside a returned shot. Give Program a circular lens on a solid plate and a `4px` double rail outside the picture. Use `#FF9E9C` for the lens rim, double rail, Program route port, and source mark. Repeat the square and dot on the corresponding input. Show both **PVW** and **PGM** when an input occupies both buses.

## Motion & Micro-interaction

Show press depth on contact without easing. Cancel an incomplete press when the pointer leaves, the operator presses Escape, the cue or method changes, or the window loses the foreground. Returning to the same cue does not revive an old press. A pointer click or a valid key release can submit a take. A take retires all other held presses. Key repeats never submit a take.

Cut swaps the pictures, names, and tallies and adds one history entry in the same frame. Fade blends the actual Program picture into the prepared picture over `400ms`. During the blend, keep the original bus identities and prevent edits or another take. At completion, swap both buses, disarm Preview, and append one record together. A fade that has already started settles once; it does not need another take when the window returns.

After settlement, a `280ms` acknowledgement runs along the route from Preview to Program. A new cue or take, a change in path size, or leaving the foreground removes the trace. It never delays either method or crosses a picture.

With reduced motion, Fade settles immediately without a picture blend. Keep the selected method, the same guarded swap, and the Fade history entry. Show the full acknowledgement path for `280ms` without movement. Keep contact contrast without key travel.

## Voice & Content Strategy

Use **Preview** for the left bus and **Program** for the on-air bus. Label a returned shot **Not armed** beside Take and identify its **Arm** action with the input number. Show **Mixing** while a fade is in progress. Label each take record with the shot name, ordinal, and method.

## Components

- **Take key.** The socket owns the hit area and focus outline. The cap supplies contact feedback. Use `T` inside the focused desk, or Space or Enter on the focused key. Release to take. If Take still has focus when it disables, focus the returned shot's Arm button.
- **Methods.** Cut and Fade set the method without cueing or sending a shot. The selected method stays underlined.
- **Program tally.** Keep the lens and double rail in the same place. Change the input bank's Program mark when the take settles.
- **Inputs and recent takes.** Select a radio, press `1` through `6`, or select a history record to cue a shot. Selecting the visible returned input again arms it. **Arm** does the same without moving the Preview picture.
- **Studio window.** Losing the foreground or visibility cancels pending contact and the route trace. If the window is hidden during a committed fade, settle that take without replaying the blend. Preserve both buses and history on restore. Do not move focus in response to a window notification.

## Do's and Don'ts

- Keep the aperture size and caption baseline equal, even when the monitor pictures match.
- Do not arm Preview as a side effect of a swap or send a shot on contact alone.
- Do not use the red tally color for selection or focus.
