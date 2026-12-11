---
version: alpha
name: Graphite Decks
description: A compact graphite performance workspace with separate headphone and Master controls.
colors:
  primary: "#20C5E9"
  rack: "#171717"
  waveform: "#101010"
  text: "#D2D2D2"
  track-title: "#E3E3E3"
  metadata: "#B2B2B2"
  focused-deck: "#E5A349"
  cue-idle: "#141414"
  cue-active: "#12A5CA"
  cue-active-ink: "#051F2B"
  keyboard-focus: "#FFF0A4"
typography:
  performance:
    fontFamily: 'Arial, Helvetica, sans-serif'
    fontSize: 12px
    lineHeight: 1.2
  track-title:
    fontSize: 14px
    fontWeight: 600
  channel-key:
    fontSize: 8px
    lineHeight: 1
rounded:
  deck-key: 1px
  crossfader-cap: 2px
spacing:
  deck-wave: 94px
  compact-wave: 66px
  cue-key: 28px
  crossfader-slot: 29px
components:
  cue-key:
    backgroundColor: "{colors.cue-idle}"
    textColor: "{colors.text}"
    typography: "{typography.channel-key}"
    height: "{spacing.cue-key}"
    rounded: "{rounded.deck-key}"
  cue-key-active:
    backgroundColor: "{colors.cue-active}"
    textColor: "{colors.cue-active-ink}"
  waveform:
    backgroundColor: "{colors.waveform}"
    height: "{spacing.deck-wave}"
  crossfader:
    height: "{spacing.crossfader-slot}"
---

# Mix Booth

## Overview

A DJ prepares tracks in the Browser and auditions an incoming deck without changing the Master mix. Decks, channel controls, the crossfader, and the headphone controls stay distinct in the Mixer layout. [Open the working study](experience/index.html).

Use dark playback wells and keep track metadata quieter than the track title and performance controls. [Traktor Pro's Internal Mixer](https://docs.native-instruments.com/online-guides/traktor-pro-manual/en/traktor-overview.html#mixer-channel) informs the channel Cue, separate headphone mix and volume, and the crossfader that blends assigned channels in Master.

On an empty deck, the load key names the selected Browser track. Show both the selection and the destination before loading. Expose the Master and Cue feeds as separate live level traces beside their values.

Keep the deck pair, mirrored channel controls, independent PFL keys and crossfader. A Cue selection alone must not move the Master meter.

## Colors

Use satin metal for the light rack and graphite for the dark rack. Keep waveforms, track readouts, and level meters in dark wells in both appearances. Use amber on the focused deck letter and cyan on active performance controls, including a latched headphone Cue. Keep keyboard focus distinct from the audible route. Keep the Cue label and pressed state visible in addition to its fill.

## Typography

Set track names in compact 14 px semibold type at wide sizes. Place lower-contrast metadata below the track name. Use tabular figures for tempo and elapsed time. At narrow widths, keep the deck letter and the control being adjusted visible even when secondary metadata is hidden.

## Layout

Place Deck A and Deck B outside the two mixer channels. Put the crossfader below the bank, with the headphone mix and volume in their own group. Keep the output selector separate from both. At 390 px the observed waveforms were 159 × 66 px each and the crossfader slot was 181 × 29 px. Compact mode places controls below the paired decks rather than turning the decks into a list.

## Elevation & Depth

Recess the waveform and crossfader slot. Give the fader cap a light center stripe and the dials a single indicator. A low inset highlight on a key distinguishes a control from a meter. Do not apply playback or cue emphasis to cover artwork.

## Shapes

Use low-radius rectangular keys for functions and round dials for continuous values. Keep the horizontal crossfader cap distinct from vertical channel controls. The visible cut line in the cap indicates position, not measured level.

## Motion & Micro-interaction

Make latched Cue feedback immediate. The waveform moves with its own deck position and the meters track their respective signals. Do not move the fader cap, deck clock, or Master indicator in response to a private headphone selection. Reduced motion must not erase a playhead, cue, or measured level.

## Voice & Content Strategy

Use **Headphone CUE** for the channel toggle, **Headphone MIX** and **Headphone VOL** for the listening controls, and **Crossfader** for the Master mix control. Name the deck in accessible labels. Distinguish the deck transport's **CUE** from the headphone command. **Listen to Headphones Cue** selects what the browser plays. The selection does not show whether two physical outputs are connected.

## Components

- **Headphone CUE.** Show the latched state on each deck's own channel. Keep the label readable and the active state distinct from the resting state while the pointer is over the key.
- **Crossfader.** Keep the assignment buttons beside the slot and the balance readout close to the cap. Moving the crossfader changes the Master mix without changing headphone routing.
- **Output selector.** Label actual listening choices. Keep monitoring distinct from Master recording and from loading or preparing a track.

## Do's and Don'ts

Judge private Cue by its channel control and headphone feed, not by an album image or the presence of a moving waveform. Do not make hovering a latched Cue look like releasing the latch. Do not treat Master recording as evidence that a separate physical headphone output exists.
