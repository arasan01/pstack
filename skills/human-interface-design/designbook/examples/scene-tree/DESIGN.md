---
version: alpha
name: Scene tree
description: A courtyard level editor for placing actors on fixed sockets in world space.
colors:
  primary: '#E9CE97'
  ink: '#E5EBED'
  secondary-ink: '#B6C2C6'
  pane: '#20282D'
  toolbar: '#282F35'
  field: '#141C21'
  selected-row: '#383E3E'
  viewport: '#202A30'
  compass: '#202D36'
  socket: '#B2DED6'
  axis-x: '#FF9194'
  axis-y: '#BDDE8B'
  axis-z: '#9ECAFF'
  warning: '#FFD3BD'
  warning-ground: '#44302A'
  light-pane: '#EDF0F0'
  light-field: '#FFFFFF'
  light-ink: '#202B32'
  light-warning: '#732C16'
  light-warning-ground: '#F6E4D9'
typography:
  interface:
    fontFamily: system-ui, sans-serif
    fontSize: 13px
  section:
    fontFamily: system-ui, sans-serif
    fontSize: 12px
    fontWeight: 650
  actor:
    fontFamily: system-ui, sans-serif
    fontSize: 15px
    fontWeight: 700
  coordinate:
    fontFamily: ui-monospace, monospace
    fontSize: 12px
  offset:
    fontFamily: ui-monospace, monospace
    fontSize: 11px
spacing:
  panel-inset: 10px
  wide-toolbar: 42px
  compact-tray: 39px
  compact-panel: 142px
  compass-edge: 65px
rounded:
  command: 3px
  field: 3px
components:
  scene:
    backgroundColor: '{colors.pane}'
    textColor: '{colors.ink}'
    typography: '{typography.interface}'
  panel-heading:
    backgroundColor: '{colors.toolbar}'
    typography: '{typography.section}'
  secondary-label:
    textColor: '{colors.secondary-ink}'
  selected-actor:
    backgroundColor: '{colors.selected-row}'
    textColor: '{colors.ink}'
  selected-node-icon:
    textColor: '{colors.primary}'
  inspector:
    backgroundColor: '{colors.pane}'
    textColor: '{colors.ink}'
    padding: '{spacing.panel-inset}'
  actor-name:
    typography: '{typography.actor}'
  position:
    backgroundColor: '{colors.field}'
    textColor: '{colors.ink}'
    typography: '{typography.coordinate}'
    rounded: '{rounded.field}'
  position-x-label:
    textColor: '{colors.axis-x}'
  position-y-label:
    textColor: '{colors.axis-y}'
  position-z-label:
    textColor: '{colors.axis-z}'
  offset:
    textColor: '{colors.socket}'
    typography: '{typography.offset}'
  warning:
    backgroundColor: '{colors.warning-ground}'
    textColor: '{colors.warning}'
  light-inspector:
    backgroundColor: '{colors.light-pane}'
    textColor: '{colors.light-ink}'
  light-position:
    backgroundColor: '{colors.light-field}'
    textColor: '{colors.light-ink}'
  light-warning:
    backgroundColor: '{colors.light-warning-ground}'
    textColor: '{colors.light-warning}'
  viewport:
    backgroundColor: '{colors.viewport}'
  compass:
    backgroundColor: '{colors.compass}'
    width: '{spacing.compass-edge}'
  command:
    backgroundColor: '{colors.toolbar}'
    rounded: '{rounded.command}'
  projection-toolbar:
    backgroundColor: '{colors.toolbar}'
    height: '{spacing.wide-toolbar}'
  tray-switch:
    backgroundColor: '{colors.toolbar}'
    height: '{spacing.compact-tray}'
  tray-panel:
    backgroundColor: '{colors.pane}'
    height: '{spacing.compact-panel}'
---

# Scene tree

## Overview

The [Scene tree study](../index.html#app=scene-tree) is a courtyard level editor. A level designer selects an actor, checks it against a fixed socket, and edits its world position. The hierarchy names the target. The model shows what is in front of it and where it meets the floor. The Inspector holds the exact position and remaining move. The [standalone editor](../scene-tree.html) opens the same local model without the desktop shell.

## Colors

Use a leading bar and a heavier name for the selected Scene row. In dark appearance, use `primary` for the leading bar and node icon. In light appearance, use `#674A13` for both. Use `primary` for the visible mesh contour in either appearance. Pane dividers are `#414D54` in dark appearance and `#A4AFB3` in light appearance. Use a separate 2-pixel focus ring. Use `#C3E5FF` in dark appearance and on the viewport, and `#145A94` in light appearance. Mark an invalid field with a dashed border and a warning beside the fields. The warning does not recolor the model.

Use labeled axes with different strokes. X is solid, Y has long dashes, and Z has short dashes. Use open corners for stationary sockets, a solid line for the remaining move, and a dashed line and footprint for travel during a drag. A dotted drop line shows the relation to the floor when the actor is above or below it. Preserve these marks in grayscale and forced colors. In forced colors, use system focus and border colors for the controls. The viewport retains its shaded faces and uses the axis letters and stroke patterns to distinguish them.

## Typography

Use 13-pixel system text for controls. Set the selected actor name at 15 pixels in the wide Inspector and 13 in the tray. Set the position fields in 12-pixel monospace. Use 11-pixel monospace for the socket delta, projection label, and displacement during a drag. Show the unit once above the XYZ fields.

## Layout

Place Scene at the left and Inspector at the right, with the viewport between them. Use a Scene width of 208 to 232 pixels and an Inspector width of 212 to 264 pixels. Leave 5 pixels between the XYZ fields. On coarse pointers, use at least 44 pixels for the height of selectable rows, position fields, and placement commands. Keep the camera compass inside the top-right viewport corner. Keep model and camera commands in distinct locations.

At 640 pixels or less, put the viewport above the Scene and Inspector switch and a 142-pixel panel. Show one panel at a time at full width. On coarse pointers, use a 46-pixel switch and a 146-pixel panel. At 320 × 360 inside the shell, keep the viewport fixed as the panels switch. Keep the actor name, the three fields, and Apply together. Scroll the panel rather than moving the viewport to reach the remaining controls. Leave the gallery link and standalone title out of the shell window.

## Elevation & Depth

Shade the top and two exposed sides of the walls, terrain, and actors. Near geometry hides far geometry, and the same visible surfaces determine what a press can select. Ground marks use the model's floor at world Y zero. The shadow separates from a lifted actor as its height rises. Top uses the same mesh, floor, socket, and history. It omits shadows.

Use an opaque compass so the grid does not run through its small axis letters. Keep the Inspector and numeric fields opaque. Acrylic belongs to the shell layer around the editor, not to the precision controls.

## Shapes

Use 3-pixel corners on command and point-entry fields. Draw small triangular axis tips with broader hit regions. The outer part of the shaft accepts a drag. The center does not. A nearby visible actor takes priority over the invisible part of a handle. Use a negative label when a handle must face the opposite direction to clear an edge or a neighbor. Omit a handle when its axis has little screen length or no clear tip. Its Inspector field remains available.

## Motion & Micro-interaction

Orbit and axis previews follow the pointer without easing. A drag moves one world axis. Keep the dashed origin fixed until commit or cancellation. The displacement measures travel since press, not distance to the socket. Release over **Cancel** or press Escape to discard the preview. Lost capture and pointer cancellation also discard it. Releasing a moved axis elsewhere commits one edit.

**Align to socket** commits the socket's XYZ position. The model moves to that position over 150 milliseconds unless the system requests reduced motion. The Inspector reports the committed value. **Undo** and **Redo** restore the edited actor immediately by ID. They do not change the selected actor, camera, or other positions. When the shell makes the app inactive, cancel previews and text drafts. Keep completed edits and the current selection.

## Voice & Content Strategy

Name the selected actor and its socket. Show the signed XYZ move required to reach the socket. Use **Aligned** only when all three components are zero. Report ground contact separately so height remains clear in Top. On input errors, name the axis, valid range, and recovery key. Preserve the last valid placement until an edit succeeds.

## Components

- **Scene.** Filter actor and layer names. Expand matching branches during a search and restore their prior state when the query clears. Layer visibility does not select or move an actor.
- **Position.** Apply or Enter commits the three integer fields as one edit. Escape or leaving the form discards the draft. X accepts 12 to 280, Y accepts −28 to 70, and Z accepts 12 to 152. Inside a field, the browser handles text Undo.
- **X ruler.** Use the same 12 to 280 scale for every actor and view. A fixed triangle marks the selected actor's socket on X. Use the ruler to adjust X without dragging a viewport handle.
- **Camera.** Drag the compass or use its arrow keys to orbit. Press the compass to switch between 3D and Top. **Frame** or F brings the selected actor closer. **Frame** again or Shift+F fits the courtyard. Framing does not move an actor, and changing selection does not recenter the view.

## Do's and Don'ts

Keep the scene visible while reviewing a coordinate or choosing another actor. Let the fixed socket, contact mark, and nearby geometry explain a placement. Do not carry the camera with an actor, change which actor receives Undo when selection moves, or infer alignment from X alone.
