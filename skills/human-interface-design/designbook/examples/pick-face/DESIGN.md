---
version: alpha
name: Pick face
description: An orbitable warehouse rack and receiving dock for verifying and recording an outbound pick.
colors:
  paper: "#EFF1EE"
  surface: "#FBFCF9"
  ink: "#263430"
  quiet: "#43534D"
  primary: "#493358"
  expected: "#EDE6F2"
  transfer: "#F1C500"
  rejection: "#941F2B"
  rejection-fill: "#FCEEF0"
  model-field: "#E6EBE5"
typography:
  address:
    fontFamily: 'ui-monospace, SFMono-Regular, Consolas, monospace'
    fontSize: 13px
    fontWeight: 760
    lineHeight: 1.15
  command:
    fontFamily: 'system-ui, sans-serif'
    fontSize: 14px
    fontWeight: 730
spacing:
  command: 44px
  plate: 27px
  short-plate: 23px
rounded:
  command: 6px
  plate: 3px
components:
  workspace:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
  viewport:
    backgroundColor: "{colors.model-field}"
  tally:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.quiet}"
  plate:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.address}"
    height: "{spacing.plate}"
    rounded: "{rounded.plate}"
  compact-plate:
    height: "{spacing.short-plate}"
  expected-plate:
    backgroundColor: "{colors.expected}"
    textColor: "{colors.primary}"
  rejected-plate:
    backgroundColor: "{colors.rejection-fill}"
    textColor: "{colors.rejection}"
  selected-receiver:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.surface}"
  secondary-command:
    backgroundColor: "{colors.expected}"
    textColor: "{colors.primary}"
    typography: "{typography.command}"
    height: "{spacing.command}"
    rounded: "{rounded.command}"
  confirm-pick:
    backgroundColor: "{colors.transfer}"
    textColor: "{colors.ink}"
    typography: "{typography.command}"
    height: "{spacing.command}"
    rounded: "{rounded.command}"
---

# Pick face

## Overview

The [Pick face study](../index.html#app=pick-face) follows a picker filling the receiving tote for order PK-048. The rack and tote share one three-dimensional model. The picker can turn the view to inspect depth, compare shelf addresses in the same aisle, and see where the packages land. Verification identifies the units to take. Confirmation records the transfer.

## Colors

Use muted green-gray for steel and the tote. Use kraft tones for cartons and tape rolls, and blue-gray for blade boxes. Keep color accents on the controls that carry meaning. A chevron marks the expected address; a cross and dashed border mark the rejected address. A separate outline marks keyboard focus. Reserve yellow for **Confirm pick**. Use dashed floor positions and contrasting diagonal marks on the packages to show a prepared pick without relying on color.

## Typography

Use system type for the active product and commands. Use bold monospace type for addresses and the count on each plate. Keep the plate text horizontal as the model turns. Use the same monospace style for the order ID, scene tally, and line progress.

## Layout

Keep the two-tier, three-bay rack and P-17 beside each other, including in a 320 × 360px work area. At 720px or wider, put the scanner beside the scene. At smaller widths, put it below. Keep the active product and order ID above the scene and the order lines below the working area. If text wraps or the window gets smaller, let the document scroll instead of pinning the scanner over the scene.

## Elevation & Depth

Project the shelf frames, package volumes, and tote walls from shared model coordinates. Set the front uprights back from the shelf lip so they leave more of the package tops in view as the rack turns. Keep the address plates opaque. Separate the full hit rectangles and keep them clear of the planned pick's package tops and tote positions. Draw a line to each displaced anchor without covering those surfaces.

## Shapes

Draw cable ties as taped cartons, packing tape as rolls with a visible core, and blade boxes as low rectangles. Keep the same package shape in the source, in transit, and at the destination. Use native buttons for address plates and commands. The picker can also select eligible bays and the tote by pressing their projected surfaces.

## Motion & Micro-interaction

Drag horizontally across the scene to orbit. Use the arrow buttons to turn in 12° steps, or select the angle readout to restore the initial view. A turn does not select stock, verify a scan, or post a receipt. The projection keeps following the model while the packages are moving.

On confirmation, the marked units clear the shelf and cross the dock before settling into their assigned positions. The tally separates units on the shelf, units traveling, and units in the tote. The posted line counts as picked as soon as the receipt exists. With reduced motion, put the units at their final positions immediately. A window switch, minimize, resize, or line change settles an in-progress transfer without changing its receipt. Reset restores the sample stock and camera. Restoring a Shell window does not move focus or replay a transfer.

## Voice & Content Strategy

Distinguish the handling quantity from the package contents: six boxes of `CT-200-BK`, with 100 ties per box. Start a rejected scan with "Wrong bin" and name both the expected and the read code. Do not attribute an unknown code to a shelf. Report the quantity added by the current pick separately from the tote's total.

## Components

- **Receiver.** Select P-17 on the model or its plate. The order has only one assigned tote. A successful source verification for P-17 can select that tote without a separate press. Confirmation still requires a verified source and a selected receiver.
- **Shelf plate.** Keep each count next to its address at every angle. Mark a verified or recorded source with a check. A rejected A3 read marks A3 and leaves the expected A2 plate unchanged.
- **Verification form.** A verified A2 scan marks six boxes and six floor positions. A2 still has eight on hand and progress stays at zero. Only confirmation leaves two boxes at A2 and posts one line.
- **Next line.** Keep **Next** to the right, outside the left-hand confirmation target. The picker can choose it immediately. After all lines are picked, show **Order picked** as text.

## Do's and Don'ts

- Keep address selection, rejected reads, and keyboard focus distinct.
- Do not turn a view change into a stock operation.
- Do not count traveling boxes as already in the tote.
- Do not replace the receiving tote with a check in the order lines.
