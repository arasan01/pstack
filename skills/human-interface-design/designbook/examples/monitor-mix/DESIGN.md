---
version: alpha
name: Monitor Mix
description: A compact monitor console with machined controls and exposed stereo input meters.
colors:
  base: "#131617"
  strip: "#282E30"
  well: "#090C0D"
  key-face: "#373C40"
  key-pressed: "#302A22"
  ink: "#F1F1ED"
  muted: "#C1C4C4"
  primary: "#91C7A3"
  muted-route: "#FFD293"
  route-rail: "#899392"
  held-peak: "#F8F4DF"
  gain-mark: "#C0C5C5"
  cap-face: "#B9C2C1"
  cap-index: "#293435"
  focus: "#E6E6E6"
  selection: "#86BAFF"
  broadcast-face: "#DEDED8"
  broadcast-ink: "#232728"
  dark-dock-face: "#252D2B"
  dark-dock-header: "#303A35"
  dark-dock-ink: "#E0E8E1"
  dark-dock-rule: "#505E57"
  light-base: "#E2E7E5"
  light-strip: "#CCD4D0"
  light-ink: "#1A2723"
  light-route-rail: "#536960"
typography:
  heading:
    fontFamily: system-ui
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: "-0.3px"
  control:
    fontFamily: ui-monospace
    fontSize: 11px
    fontWeight: 650
  route-count:
    fontFamily: ui-monospace
    fontSize: 10px
  inspection-value:
    fontFamily: ui-monospace
    fontSize: 11px
    fontWeight: 650
  inspection-unit:
    fontFamily: system-ui
    fontSize: 9px
spacing:
  fader-hit-width: 56px
  fader-cap-width: 40px
  fader-cap-height: 16px
  meter-rail-width: 10px
  strip-width: 80px
  instrument-height: 160px
  compact-instrument-height: 92px
  coarse-key-height: 44px
  bank-width: 480px
  wide-dock-breakpoint: 740px
  wide-console-max: 1120px
  compact-bank-width: 256px
  compact-return-lane: 16px
  short-window-bank-width: 320px
  short-window-strip-width: 102px
  short-window-return-lane: 14px
rounded:
  cap: 3px
components:
  console:
    backgroundColor: "{colors.base}"
    textColor: "{colors.ink}"
  channel-strip:
    backgroundColor: "{colors.strip}"
  meter-well:
    backgroundColor: "{colors.well}"
  meter-segment:
    backgroundColor: "{colors.primary}"
  held-input-peak:
    backgroundColor: "{colors.held-peak}"
  gain-position-mark:
    backgroundColor: "{colors.gain-mark}"
  grip-cap:
    backgroundColor: "{colors.cap-face}"
    width: "{spacing.fader-cap-width}"
    height: "{spacing.fader-cap-height}"
    rounded: "{rounded.cap}"
  grip-index:
    backgroundColor: "{colors.cap-index}"
  broadcast-rail:
    backgroundColor: "{colors.route-rail}"
  scale-label:
    textColor: "{colors.muted}"
  mute-key:
    backgroundColor: "{colors.key-face}"
    textColor: "{colors.ink}"
    rounded: "{rounded.cap}"
    typography: "{typography.control}"
  latched-mute-key:
    backgroundColor: "{colors.key-pressed}"
    textColor: "{colors.muted-route}"
  focus-ring:
    backgroundColor: "{colors.focus}"
  selected-channel-mark:
    textColor: "{colors.selection}"
  broadcast-panel:
    backgroundColor: "{colors.broadcast-face}"
    textColor: "{colors.broadcast-ink}"
  broadcast-dock-dark:
    backgroundColor: "{colors.dark-dock-face}"
    textColor: "{colors.dark-dock-ink}"
  broadcast-dock-header-dark:
    backgroundColor: "{colors.dark-dock-header}"
    textColor: "{colors.dark-dock-ink}"
  broadcast-dock-scale-rule-dark:
    backgroundColor: "{colors.dark-dock-rule}"
  console-light:
    backgroundColor: "{colors.light-base}"
    textColor: "{colors.light-ink}"
  channel-strip-light:
    backgroundColor: "{colors.light-strip}"
    textColor: "{colors.light-ink}"
  broadcast-rail-light:
    backgroundColor: "{colors.light-route-rail}"
  broadcast-count:
    typography: "{typography.route-count}"
  inspection-value:
    typography: "{typography.inspection-value}"
  inspection-unit:
    typography: "{typography.inspection-unit}"
---

# Monitor Mix

## Overview

Use the [Monitor Mix window in Interface Studio](../index.html#app=monitor-mix) to compare six stereo inputs and adjust their sends to Broadcast. **Play demo** starts locally generated stereo signals at an attenuated output level. No microphone, files, or network are used. Each input is measured before channel gain and the Broadcast mute gate. The Broadcast meter estimates the selected channel's send peak from its measured held input peaks and gain. It is not a measurement of the mix.

## Colors

Use green segments for input level and a flat ivory stroke for each measured held peak. Keep both marks on black rails. Use the center mark for gain position, a blue dot for selection, and a broken path below a latched **M** key. Use a dark Broadcast dock in dark appearance and a light dock in light appearance. In forced colors, use Canvas wells, narrower CanvasText fills, and full-width Highlight strokes for the held peaks.

## Typography

Set the title in a regular 17 px system face with tight tracking. Use monospace for the channel numbers, key legends, send count, and exact values. Reveal gain and both held peaks in the input band when the operator hovers over, taps, or focuses a channel name. Show the exact send estimate while the demo is playing and the selected send is open. In a narrow window, show that value on inspection only. Set dB and dBFS units smaller than the values.

## Layout

Keep six 80 px strips adjacent in the 480 px bank. Align the input meters within each row. Lead each input into its **M** key, then into a vertical route gate. Join the gates to the same Broadcast rail.

At 740 px and above, dock Broadcast to the right of the bank and connect the route rail to the bottom center of the send meter. Align the selected send estimate and both held input peaks to the vertical dBFS scale. Keep the held values labeled as input measurements, not output measurements.

Below 480 px, use two rows of three strips. Use a 16 px lane on the right to join the rows to Broadcast. Reduce the instrument height to 92 px and keep the mute keys 44 px high. Give the fader a 56 px input target across the slot and both meter rails. The raised cap is 40 px wide.

In Interface Studio, start the bank at the top left of the window. The Shell supplies the window title. Keep the −60…0 dBFS meter scale in the Broadcast header. At 320 to 479 px wide and 560 px high or less, keep two rows of three. Use 102 px strips, with each 44 px mute key to the right of its 56 px fader target. Route the gate below the key to the rail at the bottom of its row. Join both rows in the 14 px right lane. At widths below 320 px, keep the mute keys below the faders. If the work area is too short, scroll within the window rather than scaling the controls.

## Elevation & Depth

Keep the meter rails below the strip face. Give the recess a dark upper lip and the cap a light cut edge with a shadow below. Use a flat line for the Broadcast rail. Recess **M** on contact and leave it recessed when latched. Draw a break below a latched key. Keep the keyboard outline distinct from the mute and selection marks.

## Motion & Micro-interaction

Show the opaque cap only after vertical pointer movement. Make the cap and selected send estimate follow the edit without easing. Hide the changing exact gain and send values during a pointer drag. Leave the rest of the rails and the held input values readable. On release or interruption, hide the cap. Keyboard adjustments leave the meters exposed. The meters update from the signal, without decorative interpolation. Smooth changes to the audible gain.

## Components

- **Channel names.** When a channel name has focus, Left and Right select the adjacent channel in the row. In the two-row bank, Up and Down select the channel in the same column. Tab moves from the name to its fader. Selection does not change gain or mute.
- **Fader instrument.** The instrument captures pointer gestures and updates the same range input that keyboard and assistive technology use. Arrow keys adjust by 0.5 dB. Home and End set the limits. A relative pointer drag starts at the existing gain. Release or an interruption keeps the last gain. Escape restores the gain at the start of a pointer drag.
- **Window lifecycle.** Stop playback and release the active grip when the window leaves the foreground or becomes hidden. Keep the last effective gain, the selection, mute state, and held peaks. The operator must press **Play demo** to start audio again.
- **Mute key and send gate.** Mute only the signal after channel gain. The input level keeps following its source and the held peak stays on the input rail. Keep the route break visible without color.
- **Broadcast panel.** Keep the count of open routes separate from the selected channel's estimate. Clear signal fills while the demo is stopped and leave the measured hold marks available.

## Do's and Don'ts

Use depth for controls and flat marks for measurements. Do not use a strip tint for selection, a reflection for route state, or a floating readout over neighboring meters.
