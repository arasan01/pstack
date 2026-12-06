---
version: alpha
name: Contact Slate
description: Visual specification for programming and reviewing a prepared measurement routine offline.
colors:
  primary: '#222a31'
  surface: '#edf0f2'
  panel: '#f9fafb'
  line: '#bac2c8'
  muted: '#4a5965'
  command-blue: '#164f84'
  focus: '#005dba'
  teal: '#007b7d'
  view-center: '#15999b'
  view-edge: '#006d71'
  view-label: '#004d50'
  contact-light: '#e9fff9'
  contact-edge: '#185b6b'
  active-feature: '#fff450'
  graphic-focus: '#fff4a1'
typography:
  workbench:
    fontFamily: 'Segoe UI, Tahoma, Arial, sans-serif'
    fontSize: 13px
    lineHeight: 1.36
  routine:
    fontFamily: 'Consolas, Lucida Console, monospace'
    fontSize: 12px
    lineHeight: 1.45
rounded:
  toolbar-button: 2px
spacing:
  work-area-gap: 5px
  title-inline: 7px
  button-inline: 8px
components:
  graphic-readout:
    backgroundColor: '{colors.view-label}'
    textColor: '#ffffff'
  contact-dot:
    backgroundColor: '{colors.contact-light}'
---

# Contact Slate

## Overview

In [Gauge Bench](experience/index.html), a programmer works with prepared contact samples. The part, routine, and report show which feature each contact belongs to. The workspace does not connect to a coordinate measuring machine.

Use pale panels with gray dividers and steel-blue commands. Keep the teal graphic display distinct from the controls so the part and its contact markers are easy to locate.

**Workflow reference.** [Hexagon PC-DMIS CAD++](https://docs.hexagonmi.com/pcdmis/2023.2/en/helpcenter/mergedProjects/core/01_intro_topics/Comparison_of_Offline_and_Online_Modes.htm) is the reference for offline programming.

## Colors

Use pale chrome around a teal graphic display. Steel-blue command ink against the panel is 8.08:1. On the part, outline the active aperture in `#fff450`, and identify accepted contacts with pale dots edged in `#185b6b`. A focus outline belongs around the viewport or control, not around the measured feature. The routine and Results keep the feature ID readable without color.

## Typography

Use the UI face for labels and inputs. Use monospace for routine commands so feature IDs and measured values line up. Keep nominal diameter and actual diameter distinct. Show `mm` with geometry readings, and use tabular figures for camera angles.

## Layout

Place the routine, Graphic Display, and strategy beside one another at desktop widths. Under 520 px, stack Graphic Display, strategy, and routine in that order. At 390 px the measured graphic display canvas is 376 × 252 CSS px. Keep orbit controls in the display corner so the feature stays visible while the operator changes the view.

## Elevation & Depth

Use shaded wall geometry to show the inside of each bore. Render contacts at their corresponding points on the model, not on a separate results overlay with no spatial anchor. A teal radial field separates the steel part from the work area. Keep gradients in the surrounding chrome shallow enough that the part and its contact marks read first.

## Shapes

Use 2 px toolbar corners and thin pane edges. Keep the aperture contour separate from the small circular marks for recorded samples. Hold callouts outside the feature where needed, and connect them with a leader.

## Motion & Micro-interaction

Orbit moves the projection of the feature and its contact marks together. It does not change fitted values or run the routine again. In the compact reduced-motion review, the canvas had no CSS transition.

## Components

**Measured circle.** Create adds the command, while Run Offline fits prepared contacts. In the reviewed Flange Inspection routine, CIR4 showed six contact marks and an actual diameter of 12.018 mm beside the 12.000 mm nominal. After orbit, the display still reported CIR4 as measured. These marks show simulated positions on the aperture, not live probe telemetry.

## Do's and Don'ts

- Keep the same feature ID on the part, in the routine, and in the result.
- Draw the contact markers on the geometry; keep the active outline separate.
- Do not present a programmed feature as measured before the offline run.
- Do not claim hardware contact, collision clearance, or a certified reading from prepared data.
