---
version: alpha
name: Mix booth
description: A two-deck mixer for preparing a phrase on headphones while another deck feeds Master.
colors:
  primary: "#EBECE0"
  secondary-text: "#B3B8A9"
  canvas: "#222520"
  deck-plate: "#252824"
  mixer-plate: "#20241E"
  panel-divider: "#454C41"
  waveform-well: "#171B17"
  playhead: "#F5F2DA"
  deck-a: "#A4C4E5"
  deck-b: "#DFB88D"
  master-signal: "#BACD9F"
  pfl-signal: "#E5CA8E"
  focus: "#E3F8B6"
  key-face: "#343A32"
  key-pressed: "#1B2119"
  fader-slot: "#181C17"
  cap-face: "#646D5F"
  cap-index: "#E2E5D6"
  meter-well: "#10140F"
  device-plate: "#2C3229"
typography:
  normal:
    fontFamily: system-ui, sans-serif
    fontSize: 14px
    lineHeight: 1.25
  track-name:
    fontFamily: system-ui, sans-serif
    fontSize: 26px
    fontWeight: 650
    letterSpacing: -0.025em
  readout:
    fontFamily: ui-monospace, SFMono-Regular, Menlo, monospace
    fontSize: 11px
    lineHeight: 1.1
  rack-heading:
    fontFamily: ui-monospace, SFMono-Regular, Menlo, monospace
    fontSize: 10px
    fontWeight: 600
    lineHeight: 1
    letterSpacing: 0.075em
  meter-scale:
    fontFamily: ui-monospace, SFMono-Regular, Menlo, monospace
    fontSize: 9px
    lineHeight: 1
spacing:
  control-height: 44px
  wide-play-width: 48px
  wide-waveform-min: 175px
  compact-waveform-min: 54px
  fader-inset: 16px
  fader-slot-height: 8px
  cap-width: 23px
  cap-height: 30px
  meter-height: 10px
  tall-waveform-max: 320px
  compact-meter-height: 8px
  focus-width: 2px
rounded:
  bevel: 3px
components:
  canvas:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.primary}"
    typography: "{typography.normal}"
  deck:
    backgroundColor: "{colors.deck-plate}"
  track-name:
    typography: "{typography.track-name}"
    textColor: "{colors.primary}"
  deck-readout:
    typography: "{typography.readout}"
    textColor: "{colors.secondary-text}"
  deck-a:
    textColor: "{colors.deck-a}"
  deck-b:
    textColor: "{colors.deck-b}"
  waveform:
    backgroundColor: "{colors.waveform-well}"
    height: "{spacing.wide-waveform-min}"
  compact-waveform:
    backgroundColor: "{colors.waveform-well}"
    height: "{spacing.compact-waveform-min}"
  playhead:
    backgroundColor: "{colors.playhead}"
  mixer:
    backgroundColor: "{colors.mixer-plate}"
  rack-heading:
    typography: "{typography.rack-heading}"
    textColor: "{colors.secondary-text}"
  key:
    backgroundColor: "{colors.key-face}"
    rounded: "{rounded.bevel}"
    height: "{spacing.control-height}"
  pressed-key:
    backgroundColor: "{colors.key-pressed}"
  play-key:
    width: "{spacing.wide-play-width}"
    height: "{spacing.control-height}"
  pfl-lamp:
    backgroundColor: "{colors.pfl-signal}"
  crossfader:
    height: "{spacing.control-height}"
  fader-slot:
    backgroundColor: "{colors.fader-slot}"
    height: "{spacing.fader-slot-height}"
  fader-cap:
    backgroundColor: "{colors.cap-face}"
    width: "{spacing.cap-width}"
    height: "{spacing.cap-height}"
    rounded: "{rounded.bevel}"
  fader-index:
    backgroundColor: "{colors.cap-index}"
  meter:
    backgroundColor: "{colors.meter-well}"
    height: "{spacing.meter-height}"
  compact-meter:
    backgroundColor: "{colors.meter-well}"
    height: "{spacing.compact-meter-height}"
  meter-scale:
    textColor: "{colors.secondary-text}"
    typography: "{typography.meter-scale}"
  master-fill:
    backgroundColor: "{colors.master-signal}"
  pfl-fill:
    backgroundColor: "{colors.pfl-signal}"
  device-output:
    backgroundColor: "{colors.device-plate}"
    textColor: "{colors.primary}"
    height: "{spacing.control-height}"
---

# Mix booth

## Overview

[Mix booth](../index.html#app=mix-booth) is a two-deck mixer in Interface Studio. Each deck contains a 16-bar loop. A DJ can rehearse a handoff by moving the incoming deck to a phrase and listening before raising its Master gain. The browser sends either Master or the headphones bus to one device. It does not provide two physical outputs.

## Colors

Use blue for deck A and copper for deck B. Repeat the deck color on the ID, waveform, phrase ruler, and gain percentage. Use soft green for the Master signal and amber for the headphones signal. Distinguish a filled PFL lamp, a selected device radio ring, and a keyboard focus outline by shape, not just hue.

## Typography

Track names use system type at 15–26 px in the main layouts. Use monospace for elapsed time, tempo, bar numbers, and measured peaks. Set the shared dBFS scale one size below the meter readout. Preserve the deck letter when the track name truncates.

## Layout

Put the mixer between the decks above 700 px. Each deck keeps its track name and Play key directly above its waveform. Place each phrase label on the ruler beneath the waveform at the start of its phrase. Keep the A and B headphone keys at opposite ends of the mixer, above the horizontal crossfader. Align the two bus meters beneath the crossfader on a shared scale. Put **This device** next to those measurements, separate from **PFL select**.

At 900 × 500 px and larger, give the waveforms more height, up to 320 px. Align the divider below the headphone keys with the top edge of both waveforms. Keep the mixer controls in their compact rows.

At 700 px and below, keep the decks side by side and place the mixer across their full combined width. Both headphone keys retain their icons, and the device choices retain their radio marks. Place the presets beside the fader until the window is 310 px wide, then put them below it. At 400 px and below, keep the bar numbers and omit the visible phrase names. Button names still identify the phrases. Scroll vertically if the window is short. The Shell supplies the window title in embedded mode.

## Elevation & Depth

Recess the waveform and crossfader slot. Give the keys an upper bevel and lower contact shadow. A pressed key sits lower without moving its hit area. Keep the cap above the slot and the measured level marks flat.

## Shapes

Use a solid 23 × 30 px fader cap with a light center line. The full fader, not just its cap, accepts input across a 44 px high target. Give Play, the headphone keys, the ruler, and the device controls at least 44 px of target height. Use the entire waveform to seek. Use a thin vertical playhead and a triangular marker at its top.

## Motion & Micro-interaction

The playhead, elapsed time, and current phrase follow the same audio clock. Moving the waveform changes only that deck's position. A stopped deck stays silent until **Play**. While a deck plays, a seek replaces its source at the new position without restarting the other deck.

On touch, a tap sets the position on release. A horizontal drag updates the value as it moves. A vertical swipe scrolls without moving the fader or playhead. The visible control handles pointer input. The corresponding native slider stays available for keyboard and assistive technology.

The fader cap and both gain percentages follow pointer motion without easing or snapping to a preset. Short gain ramps in the audio graph finish at the latest setting, including after a quick reversal. **Escape** or loss of capture cancels a drag and restores its starting value. The display does not depend on decorative motion.

A dashed key border marks a pending Play request. Press the same key to cancel. **Stop all** cancels both requests, resets both positions, and clears the meters. When the Shell deactivates or hides the app, sound and pending playback stop. Positions, gain, PFL source, and device choice stay set. Returning neither restarts playback nor moves focus into the app.

## Voice & Content Strategy

**Master crossfade** changes the audience mix. **PFL select** assigns the headphones source before that fader. **This device** chooses which bus the browser plays. Keep those names distinct from transport and phrase jumps. Use **PFL** for pre-fader listen and display its assigned deck letter next to the PFL meter.

## Components

- **Waveform and ruler.** Show beat, bar, and phrase divisions with different line strengths. Tap or drag the waveform for a continuous seek. Use arrows for 0.125-second steps, Shift with arrows for 0.025-second steps, and Page Up or Page Down for a bar. Home and End reach the waveform endpoints. The four ruler keys jump to bars 1, 5, 9, and 13.
- **Crossfader.** Set A's gain to the complement of B's gain. **A only**, **Center**, and **B only** set exact values. Use the cap position to read the balance and the percentages to read the exact gain. Neither reports measured signal.
- **PFL and device.** Each headphone key sets one deck as the PFL source. The pressed face and filled lamp identify the selection even while the deck is paused. **This device** switches between the existing Master and PFL feeds without changing either bus or either deck's position.
- **Bus meters.** Measure each bus before the device selector. Use the same −40 to 0 dBFS scale for both. A bar shows the current measured peak, and a tick and number show the held peak. Silence leaves the bar empty and reads −∞ after the hold expires or as soon as both decks stop.
