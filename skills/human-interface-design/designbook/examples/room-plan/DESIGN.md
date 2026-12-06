---
version: alpha
name: Room plan
description: Place the same sofa in a room model and measured plan to compare passage widths.
colors:
  primary: "#006994"
  plan-ink: "#005273"
  paper: "#FFFFFF"
  trace-paper: "#F8FAF7"
  trace-backing: "#F0EDE4"
  trace-rim: "#A4ADA3"
  trace-registration: "#666F66"
  trace-veil: "#F9FCFA"
  ink: "#2F3438"
  muted: "#515B62"
  rule: "#E0E0E0"
  focus: "#DDF3FF"
  hover: "#EEF7FB"
  wall-cut: "#4C4940"
  wall-contact: "#564735"
  daylight: "#FFF8E0"
  sofa-face: "#DDE1CD"
  sofa-rim: "#D4DFCB"
  sofa-frame-light: "#C4CCB5"
  sofa-frame-shade: "#99A78C"
  passage: "#D7E2CA"
  clear-ink: "#315647"
  setback-ink: "#536758"
  overlap-ink: "#813A22"
  overlap-base: "#F3C5AF"
  turn-border: "#8EA6BF"
  passage-rule: "#627461"
typography:
  body:
    fontFamily: system-ui, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.4
  title:
    fontFamily: system-ui, sans-serif
    fontSize: 30px
    fontWeight: 400
    lineHeight: 1
    letterSpacing: -0.3px
  turn:
    fontFamily: system-ui, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 18px
  comparison-width:
    fontFamily: ui-monospace, SFMono-Regular, Consolas, monospace
    fontSize: 13px
    fontWeight: 600
spacing:
  sheet-width: 984px
  wide-gap: 20px
  compact-gap: 12px
  control-gap: 6px
  comparison-fill: 6px
  touch-target: 44px
rounded:
  turn: 4px
  utility: 4px
components:
  canvas:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
  header:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.muted}"
  plan-title:
    textColor: "{colors.ink}"
    typography: "{typography.title}"
  tracing-sheet:
    backgroundColor: "{colors.trace-paper}"
  sofa-footprint:
    backgroundColor: "{colors.sofa-rim}"
  turn-guide:
    textColor: "{colors.plan-ink}"
  wall-section:
    backgroundColor: "{colors.wall-cut}"
  sofa-cushion:
    backgroundColor: "{colors.sofa-face}"
  active-layout-marker:
    backgroundColor: "{colors.primary}"
  passage:
    backgroundColor: "{colors.passage}"
    textColor: "{colors.clear-ink}"
  comparison-track:
    backgroundColor: "{colors.passage}"
  comparison-width:
    textColor: "{colors.clear-ink}"
    typography: "{typography.comparison-width}"
  comparison-caption:
    textColor: "{colors.muted}"
  overlap-band:
    backgroundColor: "{colors.overlap-base}"
  overlap-width:
    textColor: "{colors.overlap-ink}"
    typography: "{typography.comparison-width}"
  turn-command:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.primary}"
    typography: "{typography.turn}"
    rounded: "{rounded.turn}"
  align-command:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.paper}"
    typography: "{typography.turn}"
    rounded: "{rounded.utility}"
  wall-contact-shade:
    backgroundColor: "{colors.wall-contact}"
  window-light:
    backgroundColor: "{colors.daylight}"
---

# Room plan

## Overview

In [Room plan in Interface Studio](../index.html#app=room-plan), place a sofa in the room model and measure the same sofa in the plan. Compare how much passage each layout leaves before moving the real furniture.

## Colors

Keep the controls white with `#E0E0E0` separators. Use blue for the current layout and darker blue on the sofa outline and turn guide. Use green for the clear passage and rust for lost width. Hatch only the portion of the sofa footprint inside the passage. The comparison rows use the same hatch to show the fraction of width lost.

## Typography

Use a 30 CSS pixel regular title in standalone mode. Use monospace for angles, dimensions, and comparison values. Align comparison values on the right. Give the standalone comparison one unit heading and label both Studio values in centimeters. Keep the passage result in the plan header at 12 CSS pixels when the drawing gets smaller.

## Layout

In a Studio window, omit the gallery link and the page masthead. Put both comparison buttons and **Undo** and **Redo** in a 44 CSS pixel top row. Give both buttons the same 61 cm scale. At 500 CSS pixels or less, show the layout letters with the same scale and width readings. Keep the full layout names available to assistive technology.

Show the measured plan and room model side by side above 680 CSS pixels. Give the model 54 percent of the width. At 680 CSS pixels or less, stack the plan above the model and give the model 55 percent of the combined height. Keep both views, the comparison, and the 44 CSS pixel model tools in view in a 320 by 360 CSS pixel Studio work area. Put the angle slider and X controls below the model tools. Use window scrolling to reach these controls in short views.

The Shell's title bar moves the window. A drag in either view acts on the study. In standalone mode, keep the gallery link and limit the sheet to 984 CSS pixels, including its side padding. At up to 500 by 440 CSS pixels, omit the standalone title and put the gallery link below the position controls.

## Elevation & Depth

Use [paper overlap to show layer order](../../../visual-design/material-light.md#choose-which-parts-need-material). Leave a strip of the warmer base sheet visible below and to the right of the tracing. Keep both registration crosses fixed in the margins. Apply the tracing tint at 36% opacity above the floor texture and below the walls, passage boundary, furniture, and dimensions. Restrict the tint to the sheet. Keep the clearance lane outside it.

Keep the controls and measurement marks flat. Light enters at the north windows. Use a narrow shadow where the cut walls meet the floor. Anchor the sofa with a narrow contact shade along its lower rim. The shade follows the sofa's pose and stops at the passage boundary. Only the true footprint contributes to the clearance and overlap hatch.

Render the room model as a cutaway with an orthographic camera. Use the plan's centimeter coordinates for the floor, room edges, passage, fixed furniture, and sofa. Shorten near wall sections to keep the sofa in view. Show the base, legs, arms, back, and cushions with separate faces. The model's light and cut heights help show depth and do not enter measurements.

Remove the tracing and contact shades in reduced transparency and forced colors. Keep the outline, pivot, dashed arc, solid ray, and dimensions in the same positions. Do not tilt the plan to show thickness.

## Shapes

Use corner brackets on the blue footprint to mark the selected sofa and a triangle beside the selected layout name. Reserve the crosshair and its central square for the true pivot. A dotted quarter arc shows the range of the turn. A solid arrow shows the current direction. Draw keyboard focus with a 2 CSS pixel outline outside the target and a 3 CSS pixel pale blue ring. Use 4 CSS pixel corners on buttons and inputs.

In the room model, **Move** draws a two-ended arrow along the room's X axis. **Rotate** draws the turn radius and a dashed line to the same floor pivot as the plan. Use a transparent 44 CSS pixel stroke for the model handle's hit area. The sofa itself is also a drag target. **Orbit** removes the furniture handle and uses the entire model view.

Grabbing the sofa in either view emphasizes the same silhouette in both. During contact, show the furniture name in the model header. Release clears the contact emphasis and keeps the selected sofa outlined. Orbit changes neither the selection nor its emphasis.

## Motion & Micro-interaction

Update the model, plan, and clearance together during sofa drags. **Move** projects the pointer's motion onto the room's X axis. **Rotate** previews the angle about the fixed pivot. Release a Rotate drag or the angle slider to set the nearest endpoint, 0 or 90 degrees. Escape or lost capture cancels a sofa drag or angle preview without adding history. The X slider sets the position on release and does not use Escape to cancel.

A direct sofa grab during an automatic turn starts at the angle already on screen. A grab without movement resumes toward the saved angle on release. Moving the sofa changes X, not the saved angle. Escape restores the saved pose without adding history. Start a touch scroll outside the room model, which reserves touch gestures for its tools.

**Orbit** changes the model camera and leaves the plan, furniture, width, and history unchanged. A canceled orbit restores the prior camera. With the model focused, use Left and Right to move the sofa or preview a turn. In **Rotate**, press Enter to set the nearest endpoint. In **Orbit**, the arrow keys change the camera heading and tilt.

**Turn 90°**, angle release, and rotation-only **Undo** and **Redo** finish with a 130 to 260 millisecond ease-out based on the angle left to travel. When another rotation starts mid-turn, begin at the last drawn angle. A layout switch or a history change that also moves the sofa takes effect immediately. With reduced motion, skip the automatic turn and keep direct manipulation. The status announcement reports the saved clearance. The angle slider's accessible value pairs the preview angle with its current clearance.

In Studio, the app starts inactive and hidden. When the window loses foreground or visibility, discard unconfirmed sofa, angle, and position changes. Release app pointer capture and draw the saved pose at once, even if a saved turn was still moving. Preserve the selected layout and both histories. Restoring the window does not move focus inside the app, restart a turn, or start a new edit. The Shell manages focus on restoration.

In Studio, press Enter in the exact X field or choose **Set X** to apply a value. Leaving the field does not apply it. Escape or leaving the window restores the saved value. Switching layouts discards the draft and shows the newly selected layout's saved X. An invalid entry shows the allowed range of 130 to 240 whole centimeters and adds no history entry. In standalone mode, leaving the edited field also applies a valid value.

## Components

- **Sofa and pivot.** Measure a 118 by 54 cm rectangle. Rotate it about the point 27 cm right and 27 cm down from the unturned top-left corner. The pivot stays in place as the sofa turns. The grab target extends 5 SVG units beyond the footprint on each side. The angle control has a separate 44 CSS pixel target.
- **Passage dimension.** Keep the reference ticks at 316 and 377 cm in the plan's coordinates. A dotted line projects the rightmost point of the rotated sofa to the fixed width lane. If that point lies outside the passage, a thin dotted line connects the projection to the near edge. Draw the clear width as a heavier solid line. Keep the width, overlap, and setback readings on one baseline instead of attaching them to the moving line.
- **Layout comparison.** Use two identical 61 cm scales with a 6 CSS pixel band. Each row is also a 44 CSS pixel selection button. The active row follows the drawing; the other row shows its saved width. Both layouts keep their own edit history.
- **Placement commands.** Fill **Align to passage** in blue when the saved sofa position overlaps. Use the disabled outline style when it does not. Keep **Turn 90°** in a fixed position with a 1 CSS pixel `#8EA6BF` border. Use the X field for whole centimeters. In **Preview turn**, use arrow keys to preview, Enter to set the nearest endpoint, or Escape to discard the preview.

## Do's and Don'ts

- Keep wall and furniture materials below the measurement marks, selection outline, and overlap hatching.
- Do not tilt the measured plan. The room model does not check clearance at other heights, collisions with fixed furniture, or door swings.
