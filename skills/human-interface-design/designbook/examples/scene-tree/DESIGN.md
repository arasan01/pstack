---
version: alpha
name: Graphite Stage
description: Follow one scene node from the hierarchy to the 3D view and Inspector.
colors:
  primary: "#83B7FF"
  chrome: "#181818"
  dock: "#282828"
  inset: "#202020"
  edge: "#3A3A3A"
  text: "#D9D9DC"
  muted: "#B0AFB3"
  row-selection: "#474747"
  row-selection-text: "#FFFFFF"
  geometry-selection: "#F4BA4B"
  viewport-focus: "#89BAFF"
  selection-readout: "#222A32"
  selection-readout-text: "#EDF2F8"
  invalid-axis: "#F29088"
typography:
  editor:
    fontFamily: system-ui, sans-serif
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.38
  selection-readout:
    fontFamily: system-ui, sans-serif
    fontSize: 12px
    fontWeight: 400
  compact-axis:
    fontFamily: system-ui, sans-serif
    fontSize: 16px
    fontWeight: 400
spacing:
  dock-gap: 3px
  inspector-min-width: 210px
  node-row-min-height: 24px
  node-row-compact-min-height: 31px
  compact-dock-button-min-height: 32px
  axis-input-min-height: 26px
  selection-readout-inset: 6px
rounded:
  dock: 3px
  control: 3px
components:
  dock:
    backgroundColor: "{colors.dock}"
    textColor: "{colors.text}"
    rounded: "{rounded.dock}"
    typography: "{typography.editor}"
  selected-node-row:
    backgroundColor: "{colors.row-selection}"
    textColor: "{colors.row-selection-text}"
  selection-readout:
    backgroundColor: "{colors.selection-readout}"
    textColor: "{colors.selection-readout-text}"
    typography: "{typography.selection-readout}"
  axis-field:
    backgroundColor: "{colors.inset}"
    rounded: "{rounded.control}"
---

# Graphite Stage

## Overview

In the [standalone Scene Tree workspace](workspace-extension/index.html), a level designer can find a node, check its world position, edit it, and run the scene to check the result. [Godot 4.7.2 Web Editor](https://editor.godotengine.org/releases/4.7.2.stable/) is the workflow reference. Dark, square docks frame the projected scene. A gray row identifies the selected node, gold outlines its mesh, and blue marks keyboard focus.

## Scene inspection

The Project Manager shows the main scene beside the project list. Orbit or pick a mesh before opening the editor. Cast shadows onto the grid to separate height from distance. Keep the project filter, Edit and Run, the editor's own camera, transforms, and history. Use the same projection and ray tests in both views, including at 390 px. The preview never edits transforms.

## Colors

Use silver docks and dark text in light mode, graphite docks and light text in dark mode. Keep numeric wells distinct from the dock and use a neutral gray fill for the selected node. Leave scene lighting, the gold mesh outline and audio meter colors unchanged. Keep a separate 2 px blue focus outline on the active control and use `viewport-focus` on `.scene-view-canvas:focus-visible`. Distinguish the error border on `.axis-field input[aria-invalid=true]` from both keyboard focus and the mesh outline.

## Typography

Use 13 px system type for the editor and tabular numerals in `.axis-field input`. Put the axis letters next to the values. Give Position, Rotation, and Scale separate legends. At 760 px and below, make transform input text 16 px. Use 12 px text in `#selection-overlay`, with 12.91:1 contrast against the overlay background.

## Layout

`.dock-layout` uses three columns with 3 px gaps. Put Scene and FileSystem on the left, the workspace in the middle, and the Inspector on the right. Reserve at least 210 px for the Inspector. At 760 px and below, each of **Scene**, **FileSystem**, and **Inspector** can open a dock above the viewport. The mesh, gizmo, and selection readout remain below. Increase the minimum row height from 24 px to 31 px. A short hierarchy does not need a separate summary card.

## Elevation & Depth

Keep dock dividers flat. In the 3D viewport, use the grid and shaded faces to show how geometry relates to the floor and neighboring meshes. The selection contour follows the projected mesh. The gizmo uses world axes rather than screen directions. Keep Output and Debugger in the lower dock so scene diagnostics do not hide the projection by default.

## Shapes

Give docks, buttons, and numeric fields a 3 px radius. Use indentation and node icons to show hierarchy. Extend the selection fill across the row. The axis labels name the axes, the gizmo marks where the operator can manipulate the object, and the viewport outline marks keyboard focus.

## Motion & Micro-interaction

Orbit redraws the scene without moving ExitGate or adding a scene history entry. An Inspector transform edits the selected node. Undo restores the prior transform without changing the current orbit. In the Animation dock, preview playback changes the displayed pose without overwriting the saved base pose. Do not use playback animation as feedback for an Inspector edit.

## Voice & Content Strategy

Use the same node name in the tree, viewport overlay, and Inspector. Show the node name and current world X in the viewport. Show all coordinates and units in the Inspector. Use the live status for committed edits and recovery, such as **Undo: ExitGate: Position X**, rather than for camera turns.

## Components

- **Scene tree.** `.node-row[data-node]` names the selected node. `aria-pressed` exposes the selection. Group the hierarchy by parent so similarly shaped objects remain distinguishable.
- **3D viewport.** `#viewport` shows focus separately from the object's `geometry-selection` outline (`#F4BA4B`). `#selection-overlay` names the node at the lower left of the view without intercepting pointer input. Show the mesh with shaded faces. Use ray picking rather than a bounding rectangle to determine which mesh is under the pointer.
- **Inspector.** `#position-x` and the other `[data-transform-field]` inputs accept an exact edit of the selected node. Enter commits the edit. Escape cancels the draft. After commit and Undo, the selected object's coordinate readout in the viewport must match the input.

## Do's and Don'ts

- Keep tree selection, viewport target, and Inspector identity in sync. Show pending field input as a draft until it commits.
- Preserve the camera across an edit and Undo. Do not make an orbit or a dock toggle edit the scene.
- Keep the command result separate from the simulation result. A script or shader in this local study is not a general-purpose runtime. A rendered Audio meter does not prove output through OS devices.
