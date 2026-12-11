---
version: alpha
name: Lime Signal Desk
description: Cool-gray mixing strips with distinct source, send, and Broadcast measurements.
colors:
  primary: "#BDED6B"
  panel: "#36434A"
  strip: "#414F56"
  text: "#D8E3E7"
  scale: "#95A7AE"
  route: "#B4E775"
  zero-level-route: "#849185"
  held-peak: "#EFF7A2"
  focus: "#E2F1F9"
  fader-slot: "#2A3A40"
typography:
  mixer:
    fontSize: 12px
  route-value:
    fontFamily: 'ui-monospace, monospace'
    fontSize: 9px
    lineHeight: 1.3
  meter-value:
    fontFamily: 'ui-monospace, monospace'
    fontSize: 8px
    lineHeight: 12px
rounded:
  fader-slot: 2px
  cap: 3px
spacing:
  insert-width: 43px
  insert-width-narrow: 41px
  inspector-width: 218px
  fader-cap-height: 16px
  destination-target: 27px
components:
  insert-strip:
    backgroundColor: "{colors.strip}"
    textColor: "{colors.text}"
    typography: "{typography.mixer}"
    width: "{spacing.insert-width}"
  fader:
    backgroundColor: "{colors.fader-slot}"
    rounded: "{rounded.fader-slot}"
  fader-cap:
    rounded: "{rounded.cap}"
    height: "{spacing.fader-cap-height}"
  route-value:
    typography: "{typography.route-value}"
---

# Monitor Mix

## Overview

The mixer operator can remove Music from Broadcast while the song and unrelated routes keep running. The workspace separates source selection, per-track controls, and destination switches. [Open the working study](experience/index.html).

The Host clip uses an original synthesized radio announcement. It gives the Host channel a speech signal distinct from Music and Room without a microphone, network connection, or system voice.

Use cool gray for the instrument faces and reserve lime for signal and route marks. [FL Studio Mixer routing](https://www.image-line.com/fl-studio-learning/fl-studio-online-manual/html/mixer.htm#Mixer_Sidechain) informs the sequence: select the source insert, operate the named destination switch, and read the resulting connection.

## Colors
+
+Use satin aluminum for the light desk and graphite for the dark desk. Keep meter wells and the cable bed dark in both appearances. Print scale marks in dark ink on aluminum so the lime signal and held peaks remain distinct from the scale.

Keep the work area cool gray. Use lime for both active signal and connected routes, and distinguish the two by shape and location. Use the pale line for the held peak and the moving fill for the current level. Show the selected insert's name and mark the selection in its strip. Keep the keyboard outline separate from the selection and the cable.

## Typography

Keep track names near their strips. Use tabular monospaced figures for exact stereo levels and route values. In the fader readout, set the `dB` unit smaller than the gain. Use `dBFS` for measured peaks, not for fader gain.

## Layout

Keep the narrow strips adjacent on shared meter, fader, and destination rows. Keep source identity visible while the insert bank scrolls. The wide mixer places a 218 px inspector beside the bank. At a mixer content width of 535 px or less, the inspector moves below it. The 43 px insert width stays in use at the tested 390 px viewport. Do not distribute excess width between the strips.

## Elevation & Depth

The gain target spans the strip over the stereo meter. A fine index becomes a solid machined cap on hover, touch or keyboard adjustment. The meter can disappear behind it. Place the hold at the foot of the meter, before the mute key. A cut breaks the printed path to the sends, not the meter tap.

Current and Master stay fixed as the insert bank scrolls. Open Music in front of the playlist. Follow each cable to its own socket, including Master.

## Shapes

A connected send has a continuous 1.3 px cable. A connected send at zero level uses a dashed line. A disconnected send removes the connection and has a distinct destination switch state. The cable geometry tells the operator whether a connection exists without requiring recognition of the green hue.

## Motion & Micro-interaction

Update the path and named edge as soon as the operator changes the send switch. Keep updating the Current meter while the selected source supplies a signal. Do not drain the source meter to animate a disconnect. Keep the peak hold and cap position readable in reduced motion. Stop the meters when the signal stops, rather than using motion to suggest ongoing playback.

## Voice & Content Strategy

Use **Music to Broadcast send** for the connection and **Mute Music track** for the different action on the strip. Label **Current** as the selected strip's post-fader stereo peak and hold in `dBFS`. The meter reads before the destination send switch. Do not describe it as a raw input meter. Name **Broadcast output** separately from the per-edge level.

## Components

- **Selected insert.** Keep the name, stereo meter, held peaks, pan, and fader associated with the same insert. Show exact gain on hover or keyboard focus without covering an adjacent strip.
- **Destination switch.** Toggle the selected source's connection to that named destination. Disconnecting Music from Broadcast leaves Music to Master and Speech to Broadcast intact. The Current meter still reports Music while it has signal.
- **Route inspector.** Keep each named edge value separate from the Broadcast output aggregate. A disconnected edge reads **Disconnected**, not zero or silence. The browser study routes and exports audio locally. It does not send audio to external broadcast hardware.

## Do's and Don'ts

Trace the source, destination switch, cable, and output separately. Do not call a falling Broadcast level proof that a source stopped playing. Do not substitute a whole-track mute for disconnecting one send, or present zero send level as removal of the connection.
