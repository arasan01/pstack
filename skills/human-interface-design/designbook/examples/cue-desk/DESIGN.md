---
version: alpha
name: Dual-Bus Slate
description: A broadcast workspace that keeps Cue Desk's prepared shot distinct from the live shot.
colors:
  primary: "#274DA1"
  on-primary: "#FFFFFF"
  picture-well: "#171B22"
  preview-tally: "#48CA68"
  program-tally: "#F0484E"
  dark:
    main: "#202126"
    panel: "#252831"
    text: "#EDF0F5"
    focus: "#9CC9FF"
  light:
    main: "#C7CCD2"
    panel: "#D4D8DD"
    text: "#171B24"
    focus: "#1D458E"
typography:
  workspace:
    fontFamily: 'Segoe UI, system-ui, sans-serif'
    fontSize: 13px
    lineHeight: 1.35
rounded:
  control: 3px
spacing:
  standard-control: 27px
  compact-control: 24px
  comfortable-control: 32px
components:
  studio-mode:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    height: "{spacing.standard-control}"
    rounded: "{rounded.control}"
  multiview-preview:
    backgroundColor: "{colors.picture-well}"
  multiview-program:
    backgroundColor: "{colors.picture-well}"
---

# Cue Desk

## Overview

The switcher operator prepares a shot in Preview while keeping Program visible. The operator changes picture and audio output through the live controls. Browsing the scene dock or editing a scene item in Preview does not take the prepared shot live. [Open the working study](experience/index.html).

Keep picture framing neutral and put the live marker beside the scene name, outside the picture. [OBS Studio Mode](https://obsproject.com/kb/obs-studio-overview#studio-mode) informs the left Preview, right Program, and separate transition. [OBS projectors](https://obsproject.com/kb/power-of-projectors) inform Multiview.

Pair the monitor captions with tally marks and repeat the bus shapes in the scene dock. Give the manual transition a calibrated travel and show the blend position during a timed take.

Keep the picture itself clean, the captions outside it, both buses visible at compact widths, and the existing scene and source commands. A partial fade can be cancelled before the tally changes.

## Colors

Follow Pearl by default. Use satin gray docks in light mode and charcoal docks in dark mode. The operator can override Pearl in **Settings > Appearance**. Keep both pictures, meter bands, and tally colors unchanged.

Blue marks selected controls. In Multiview, use green `#48CA68` for the Preview border and red `#F0484E` for the Program border. Use the same red for the live scene dot. Keep the light and dark themes on the same dark picture well so the surroundings do not recolor the shot. Keep keyboard focus separate from selection and from the red Program cue.

## Typography

Use 13 px Segoe UI with system fallbacks at default scaling. Give Preview and Program the same caption style. Keep the bus name and current scene together. Treat text inside the picture as source content, not interface type.

## Layout

At wide widths, put transitions between the paired figures. In the compact workspace, keep both pictures side by side and move the transition controls below them. At 390 px the two outer figures each measured about 188 px wide. Keep Sources, Scenes, Audio Mixer, and Controls in their docks below the picture area. Let the work area scroll rather than hiding the controls behind the pictures.

## Elevation & Depth

Use opaque dock faces and picture wells. Keep a source's adjustment handles on its image, not on a raised decoration around the monitor. Keep the dock seams thinner than the image edge and the controls shallow.

## Shapes

Keep the picture frames square, the regular controls at a 3 px radius, and the scene tally a small dot. A pressed scene row and a live dot can appear on different rows. Never require the operator to infer the live scene from the pressed row.

## Motion & Micro-interaction

A Cut swaps the bus identities and changes the Program picture immediately. A Fade blends the pictures for the chosen duration. The default quick Fade is 300 ms. Keep labels stable until the transition commits. Show the transition itself without an extra animation to acknowledge it. Under reduced motion, keep the same visible bus identities and an explicit Cut available.

## Voice & Content Strategy

Use **Preview** and **Program** in captions. Use **Transition**, **Cut**, **Fade**, and **T-bar** for their specific controls. Do not call Program a preview. The browser study records the result locally. It does not connect to streaming services or production hardware, so do not imply that an external stream is running.

## Components

- **Scene row.** Select the scene for Preview in Studio Mode. Keep the Program dot on the live row until a transition commits.
- **Source controls.** Keep the named source and its editable Preview picture together. Do not promise that controls for a shared source instance are always local to Preview.
- **Transition rail.** Keep the explicit Cut and timed choices next to the two pictures. Keep T-bar position distinct from the selected transition method.

## Do's and Don'ts

Read the two bus captions after a cue and again after a Cut. Do not rely on the brightness, content, or hue of the pictures to tell which shot is live. Never make selecting a scene look equivalent to taking it to Program.
