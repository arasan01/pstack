---
version: alpha
name: Onion view
description: An animation workspace for comparing registered drawings and correcting their spacing on held exposures.
colors:
  platen: "#242427"
  dock: "#343438"
  toolbar: "#3C3C40"
  register: "#2E2E31"
  text: "#F0EEEB"
  secondary: "#C6C3C0"
  primary: "#F3B461"
  playhead-ink: "#221A16"
  selected-exposure: "#D8CFC0"
  selected-exposure-ink: "#292529"
  move-value: "#DFCBFF"
  previous-marker: "#E69AB0"
  next-marker: "#86CABB"
typography:
  controls:
    fontFamily: system-ui, sans-serif
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.4
  timeline-heading:
    fontFamily: system-ui, sans-serif
    fontSize: 12px
    fontWeight: 650
    lineHeight: 1.4
  readout:
    fontFamily: ui-monospace, monospace
    fontSize: 11px
    fontWeight: 400
    lineHeight: 1.4
rounded:
  control: 3px
spacing:
  control-target: 44px
  exposure-track: 28px
  camera-register: 26px
components:
  workspace:
    backgroundColor: "{colors.platen}"
    textColor: "{colors.text}"
  onion-controls:
    backgroundColor: "{colors.toolbar}"
    typography: "{typography.controls}"
  position-readout:
    backgroundColor: "{colors.register}"
    typography: "{typography.readout}"
  position-draft-readout:
    backgroundColor: "{colors.register}"
    textColor: "{colors.move-value}"
  camera-register:
    backgroundColor: "{colors.register}"
    typography: "{typography.readout}"
    height: "{spacing.camera-register}"
  previous-source-label:
    backgroundColor: "{colors.register}"
    textColor: "{colors.previous-marker}"
  next-source-label:
    backgroundColor: "{colors.register}"
    textColor: "{colors.next-marker}"
  timeline:
    backgroundColor: "{colors.dock}"
  timeline-heading:
    typography: "{typography.timeline-heading}"
  playback-button:
    rounded: "{rounded.control}"
    height: "{spacing.control-target}"
  frame-tick:
    height: "{spacing.control-target}"
    typography: "{typography.readout}"
  current-frame-tick:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.playhead-ink}"
  exposure-block:
    backgroundColor: "{colors.toolbar}"
    textColor: "{colors.secondary}"
    height: "{spacing.exposure-track}"
  current-exposure-block:
    backgroundColor: "{colors.selected-exposure}"
    textColor: "{colors.selected-exposure-ink}"
---

# Onion view

## Overview

Open [Onion View in Interface Studio](../index.html#app=onion-view) to check the spacing of a rooftop jump against adjacent drawings and fixed roof edges. The **Timeline** selects an exposure. The camera edits the drawing assigned to that exposure. F03 and F04 both show A03, with A02 and A04 as the previous and next distinct drawings.

## Colors

Use charcoal for the camera surround and the dock. Amber identifies the selected frame and the playhead. Keep the same foreground and background on the selected tick during hover and press. Use a pale, solid block with a continuation rule for the selected held drawing. The keyboard focus outline uses `#B9C8FF` on dark controls and a dashed outline on the selected tick. The ruler's `#515156` dividers separate neighboring frame numbers.

The current drawing is opaque, with plum ink (`#3B293B`) and a terracotta base (`#BA775E`). Match the previous drawing's dashed contour (`#8A2946`) to its rose register mark and block border. Match the next drawing's dotted contour (`#195E58`) to its teal mark and border. Pattern and ID carry the same information without color. Do not show a skin mark for an unavailable or hidden drawing.

## Typography

Use tabular monospace for frame numbers, drawing IDs, exposure spans, and position values. Keep the pose name in each frame's accessible name and tooltip instead of repeating it in the track.

## Layout

Dock the **Timeline** against the lower edge of the camera register. Put the skin controls above the camera, with **Center** and **Δ** next to the aperture. The aperture fits the available width and height without cropping the 960 × 600 drawing field. The register beneath it identifies the visible drawings and shows the current drawing's exposure span.

Keep the previous, current, and next slots on the same register row. A missing neighbor's message takes that neighbor's slot without moving the opposite label.

Stack the frame ruler and the drawing track on one grid. Use fourteen equal columns at least 44 px wide, with a 44 px-high frame target in each column. A03 occupies one continuous block across F03–04. The playhead starts at the selected tick and extends through the drawing track. At F04, it crosses the second half of A03's block. The held span stays put if you select F03 instead.

The Studio window uses the iframe viewport without a second title or outer border. In a 320 × 360 px window, keep the camera, readouts, current drawing ID, selected frame, drawing track, and **Undo** in view. Only the timeline pans horizontally. A seek keeps the selected drawing and its adjacent exposures in view when they fit. **Position controls** opens a four-direction control above the dock rather than extending the page. Standalone mode caps the workspace at 1184 px.

## Elevation & Depth

Keep the original rooftops, skyline, and hand-drawn cat inside the aperture. Their shading belongs to the shot. Outside the aperture, omit the offset acetate edges and their shadows. Composite the neighboring drawings behind the current drawing in the shared field.

The **Opacity** slider changes only the neighboring drawings. Their fills use 38% opacity before the slider adjusts the whole skin. In reduced transparency and forced colors, switch to opaque patterned contours with a light outline behind the ink. Show **Solid outlines** in place of the slider without resetting its value. The controls use system colors in forced colors. The artwork keeps its original palette.

## Motion & Micro-interaction

Drag the current drawing with a mouse, pen, or touch. The drawing keeps the grab offset and follows the pointer in whole stage units. A cross marks the fixed origin. The line and **Move Δ** show the displacement from that origin. The two skins and the playhead stay fixed. There is no persistent selection frame on the artwork. A keyboard focus outline appears only when the drawing has visible focus and no drag is active.

Release to commit a changed position. Escape, pointer capture loss, or a seek during a drag discards the draft. The origin and **Move Δ** disappear when the draft ends. The readout identifies the edited drawing with **Moved A03**, **Canceled A03**, or **Undid A03** as appropriate. **Undo move** restores the recorded drawing, not the drawing at the current frame. At F05, undoing an A03 edit leaves A04 selected and restores A03 in the previous skin.

At rest, **Δ** measures displacement from the previous distinct drawing. It shows a dash if none exists. **Center** and both delta readouts use the original stage units. Positive Y points upward, and **Center** measures Y from the floor reference. Start at F03 with **Previous pose** and **Spacing guides** on and **Next pose** off. When a requested neighbor is unavailable, the register states **No previous drawing** or **No next drawing** in place of that skin.

Click or tap a frame to seek. Drag across the frame ruler with the mouse to scrub. A touch swipe pans the ruler without selecting a frame. On a focused frame, use the arrow keys to step, or Home and End to select the endpoints. On the focused drawing, the arrow keys move it by one stage unit. **Position controls** provides the same nudges without a keyboard. Use Command+Z or Ctrl+Z to undo. No pointer-driven movement or state change uses an animated transition.

**Play** advances at 24 fps on request, hides the skins and spacing guides, and stops at the last frame. When Studio hides or backgrounds the window, the app cancels an unfinished move, releases pointer capture, and stops playback. The selected frame, committed positions, undo history, and skin settings remain. The Shell owns focus and window controls. The app neither focuses a child control nor resumes playback on return.
