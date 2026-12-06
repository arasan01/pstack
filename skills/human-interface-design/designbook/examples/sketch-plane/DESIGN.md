---
version: alpha
name: Drafting Slate
description: Inspect and edit a projected face, then prepare a scaled drawing on paper.
colors:
  primary: "#8DC6ED"
  chrome: "#2D3744"
  panel: "#364352"
  edge: "#4B5767"
  ink: "#E2E8EF"
  model: "#242A2F"
  face-edge: "#A5ADB5"
  face-selected: "#AAE8FF"
  face-target: "#C5F4FF"
  focus: "#8DD9FF"
  picked-point: "#F9CE76"
  command: "#394657"
  status: "#263240"
  status-ink: "#CAD6E4"
  paper-surround: "#555B62"
  paper-viewport-edge: "#292E34"
  paper-printable-edge: "#7F8B98"
typography:
  workspace:
    fontFamily: '"Segoe UI", Tahoma, Arial, sans-serif'
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.3
  command:
    fontFamily: Consolas, monospace
    fontSize: 12px
    fontWeight: 400
spacing:
  compact-ribbon-height: 75px
  compact-ribbon-icon: 26px
  status-height: 30px
  paper-viewport-hit-stroke: 12px
rounded:
  tool: 2px
  input: 2px
components:
  model-stage:
    backgroundColor: "{colors.model}"
  command-area:
    backgroundColor: "{colors.command}"
    textColor: "{colors.ink}"
    typography: "{typography.command}"
  status-strip:
    backgroundColor: "{colors.status}"
    textColor: "{colors.status-ink}"
  paper-layout:
    backgroundColor: "{colors.paper-surround}"
---

# Drafting Slate

## Overview

In [standalone Sketch Plane](experience/index.html), a drafter can inspect and edit a bracket face, then place a measured view on a scaled drawing. [Autodesk AutoCAD 2027.1 documentation](https://help.autodesk.com/cloudhelp/2027/ENU/AutoCAD-GettingStarted/files/GUID-5B6347C1-B458-4336-AB2A-C16AF161B755.htm) is the workflow reference. The dark model view and bright paper distinguish the two work areas. Compact tools, a monospaced command line, and narrow face outlines leave room for the geometry.

## Colors

Reserve the darkest area for `#stage`, the model view. Use a light edge on an ordinary face and cyan on a selected one (`.face.selected`). `.face.target` uses a brighter, thicker edge when the face owns the active command. Keep amber for a picked measurement point, not a selected face. Use a separate 2 px inset focus ring on the active control. In paper space, keep the viewport boundary solid and the printable margin dashed. Do not reuse the face accent for regular page marks.

## Typography

Use the 12 px system stack in `workspace.css` for tools, tabs, and the Inspector. Set the command area in Consolas or the local monospace fallback. Its light text on the command backing has 7.78:1 contrast. The status text on `#status` has 8.84:1. Keep `mm` visible when entering a command distance or reporting a model dimension.

## Layout

Put the ribbon and drawing tabs above the model and the command line and model or paper tabs below. Keep the view cube and camera controls on the model. Keep the face name and layer near the lower edge, apart from the command prompt. At 580 px and below, the ribbon is 75 px high and scrolls across groups. The navigation widget scales to 73%. At 390 × 844 the model measured 390 by 591 px with the command area and status strip visible. The Properties palette overlays the right side at that width. It does not replace the model or change the active drawing.

## Elevation & Depth

The model uses projected contours, face shading, and grid lines to show depth. The source profile and reference geometry support inspection without looking like solid faces. Section inspection changes the displayed cut, not the solid's saved dimensions. Paper space uses a drop shadow on `.sp-sheet` against the gray surround to separate the page from the workspace. It has its own printable margin and model viewport.

## Shapes

Use 2 px radii on the tools and input fields in `workspace.css`. Use the view cube for orientation and a crosshair for picking, with grab and grabbing states for camera gestures. In `paper.css`, the 1 px viewport boundary has a transparent 12 px hit stroke. Preserve that difference between the mark and the target.

## Motion & Micro-interaction

Orbit changes the projected outline but leaves face height and Undo unchanged. On **Presspull**, show the active face and update the shape when the operator enters a distance. End the command without another geometry change. Undo restores shape at the current camera angle. Keep that distinction when the motion preference is set to reduce. The camera redraw is input feedback, not a transition that delays selection.

## Voice & Content Strategy

Identify selected objects by face and layer, such as **Top face · SOLID**. In the command area, name the command, the distance applied, and the resulting size. For example, the command reports **PRESSPULL +6 mm · Height 36 mm. Enter to end.** Keep cursor coordinates in the status strip so they cannot be read as the edited length.

## Components

- **Projected face.** In `viewport.js`, each selectable SVG face carries its `data-face` and `data-layer`. A camera change recalculates the path. The selection uses a 1.9 px `face-selected` edge (`#AAE8FF`). The command target uses a 2.5 px `face-target` edge (`#C5F4FF`). Keep the identity linked to the layer and command feedback even as the face changes position on screen.
- **Command area.** `.command` holds the named prompt, the editable value, and the result. Keep the draft separate from the committed geometry. The distance field can take an exact typed value without dragging a face. Undo updates the bracket and the command result, without moving the view cube.
- **Paper drawing.** `.sp-printable`, `.sp-viewport-boundary`, and `.sp-viewport-target` distinguish the printable margin, the model window on paper, and its hit area. Use `paper-viewport-edge` (`#292E34`) for the model window. The page and plot preview use drawing scale rather than the on-screen size of the model.

## Do's and Don'ts

- Keep object identity and measurements stable across a camera move, drawing switch, and return. Change dimensions only through a model command.
- Don't use the same cue for a hovered face, the command target, keyboard focus, and a point picked for measurement.
- Keep the plan, section, and paper sheet separate. This local format and vector output do not imply DWG compatibility or a general CAD geometry engine.
