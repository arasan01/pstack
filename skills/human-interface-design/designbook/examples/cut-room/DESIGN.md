---
version: alpha
name: Splice Slate
description: A low-glare editing workspace that makes both frames of a roll visible.
colors:
  workspace: '#232326'
  panel: '#262629'
  toolbar: '#303034'
  rule: '#17171a'
  text: '#dcdce0'
  secondary: '#aaaab2'
  frame-label: '#cccdd1'
  primary: '#5aeb72'
  active-edge-ink: '#dbffde'
  playhead: '#ff615b'
typography:
  workspace:
    fontSize: 12px
    fontWeight: 400
  frame-time:
    fontFamily: ui-monospace
    fontSize: 10px
  compact-frame-time:
    fontFamily: ui-monospace
    fontSize: 9px
spacing:
  cut-edge-width: 30px
  frame-label-height: 22px
  compact-frame-label-height: 16px
rounded:
  control: 3px
  edge-hint: 2px
components:
  toolbar:
    backgroundColor: '{colors.toolbar}'
    textColor: '{colors.text}'
  frame-label:
    textColor: '{colors.frame-label}'
    typography: '{typography.frame-time}'
    height: '{spacing.frame-label-height}'
  roll-hit-area:
    width: '{spacing.cut-edge-width}'
  roll-edge-active:
    textColor: '{colors.active-edge-ink}'
    rounded: '{rounded.edge-hint}'
---

# Splice Slate

## Overview

[Cut Room](./index.html) is a local editing workspace for judging the frame on each side of a cut. [DaVinci Resolve Edit](https://www.blackmagicdesign.com/products/davinciresolve/edit) informs the roll, which changes both clip boundaries and leaves the timeline length unchanged. A near-black surround keeps attention on the two frames.

## Colors

Light uses midtone aluminum panels and dark labels. Dark uses slate panels and pale labels. Keep the monitor surround near black in both appearances. Preserve the pictures, waveforms, scopes and meter colors so a change of appearance cannot look like a change to the cut or grade.

Keep toolbars and panels close to neutral so the frames carry the color. Mark the playhead in red and mark the affected trim edges in green. The pale roll glyph and the paired edge marks identify the active cut without requiring the editor to recognize green. Keep the red limit cue with the edge it constrains.

## Typography

Use the system sans stack at 12 px for workspace text. Use monospaced timecodes so digit changes do not shift the reading position. Set the two trim labels at 10 px. At compact widths, use 9 px labels and a 16 px label rail.

## Layout

Keep the Edit page, transport, stable ruler and keyboard roll steps. In 2-Up, place a smaller source monitor beside two equal cut frames. Identify each take directly above its image and show source duration in the bin. At 480 px, stack the source above the pair. Check both names and timecodes through a roll and Undo.

Align the video and linked audio tracks on one ruler. Keep the length readout on that timeline. In **2-Up**, place equal outgoing and incoming frames side by side, in playback order. At 720 px and below, put the source viewer above the trim pair rather than splitting the pair across rows. When a monitor is too narrow for a single label line, put the clock under its role.

## Elevation & Depth

Use opaque monitor wells and ruled track bounds. Limit layering to the cut marker, trim tint, and delta readout above the relevant track. Do not tint or blur the monitor image to indicate which cut is selected.

## Shapes

Leave the picture square-cornered. The roll target extends beyond the visible boundary. In **Trim Edit**, the center target spans the upper 55% of the cut hit region. The two side targets occupy the lower 45%. The glyph appears on hover, focus, or selection.

## Motion & Micro-interaction

During a roll, update both source frames and the frame delta from the same gesture. Do not ease the timeline or lag one picture behind the other. Escape restores the preview without recording an edit. Undo restores the previous pair after a commit. The frame change itself is the feedback in reduced motion.

## Components

- **Roll target.** Its accessible name identifies both clips. The pressed glyph shows that both edges participate. Keep the one-frame step controls available without dragging.
- **Trim monitor.** Label the left image **Last outgoing** and the right image **First incoming**. Keep each source timecode with its own picture. In the Evening Line fixture, a one-frame forward roll changes `00:00:05:23` to `00:00:06:00` and `00:00:01:16` to `00:00:01:17`. The length remains `00:17:00`.

## Do's and Don'ts

- Keep both pictures and the invariant length visible during the edit.
- Do not make a roll look like a single-edge ripple or use film-title typography in the working timeline.
