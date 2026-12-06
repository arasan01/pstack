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

## Colors

Keep the editor chrome dark. Use `dock` for side panels and `inset` for numeric wells and the central viewport frame. `.node-row[aria-pressed=true]` uses a neutral gray fill and white text (9.29:1). The renderer in `experience/viewport.js` uses gold for the selected mesh. Do not use gold for keyboard focus. Keep a 2 px blue focus outline on the active control and use `viewport-focus` on `.scene-view-canvas:focus-visible`. On `.axis-field input[aria-invalid=true]`, the error border remains separate from focus and the mesh cue.

## Typography

Use 13 px system type for the editor and tabular numerals in `.axis-field input`. Put the axis letters next to the values. Group Position, Rotation, and Scale under their own legends. At 760 px and below, make transform input text 16 px. Use 12 px for `#selection-overlay` with 12.91:1 text contrast against its own backing.

## Layout

`.dock-layout` uses three columns with 3 px gaps: Scene and FileSystem at left, workspace in the middle, Inspector at right. The Inspector reserves at least 210 px. At 760 px and below, **Scene**, **FileSystem**, and **Inspector** can each open one dock above the viewport. The mesh, gizmo, and selection readout remain below. Rows grow from a 24 px minimum to 31 px. A short hierarchy does not need a separate summary card.

## Elevation & Depth

Keep dock dividers flat. Inside the 3D viewport, the grid and shaded faces show how geometry relates to the floor and neighboring meshes. The selection contour follows the projected mesh. Its gizmo uses world axes rather than screen directions. Keep Output and Debugger in the lower dock so scene diagnostics do not hide the projection by default.

## Shapes

Give docks, buttons, and numeric fields a 3 px radius. Indentation and node icons communicate hierarchy; the selected row spans its width. Keep the axis labels, widget geometry, and viewport outline distinct. They describe an axis, a manipulation target, and keyboard focus, respectively.

## Motion & Micro-interaction

An orbit redraws the scene. It does not move ExitGate or enter scene history. An Inspector transform changes the selected node. Undo restores that edit with the current orbit intact. In the Animation dock, playing a preview changes the shown pose without overwriting the saved base pose. Do not use playback animation as feedback for an Inspector edit.

## Voice & Content Strategy

Use the same node name in the tree, viewport overlay, and Inspector. The viewport identifies the object and current world X; the Inspector carries all coordinates and units. Report a committed result or recovery in the live status, such as **Undo: ExitGate: Position X**, rather than repeating camera turns there.

## Components

- **Scene tree.** `.node-row[data-node]` names the selected node. `aria-pressed` exposes the selection. Group the hierarchy by parent so similarly shaped objects remain distinguishable.
- **3D viewport.** `#viewport` reports its focus independently of the object's `geometry-selection` outline (`#F4BA4B`). `#selection-overlay` names the node at the lower left of the view. It does not consume pointer input. Use shaded faces and ray picking to determine which mesh is under the pointer rather than relying on a bounding rectangle.
- **Inspector.** `#position-x` and the other `[data-transform-field]` inputs accept an exact edit of the selected node. Enter commits. Escape cancels the draft. The selected object's coordinate readout in the view and the input must agree after commit and Undo.

## Do's and Don'ts

- Keep tree selection, viewport target, and Inspector identity in sync. Show pending field input as a draft until it commits.
- Preserve the camera across an edit and Undo. Do not make an orbit or a dock toggle edit the scene.
- Keep the command result separate from the simulation result. A script or shader in this local study is not a general-purpose runtime. A rendered Audio meter does not prove output through OS devices.
