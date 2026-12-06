---
version: alpha
name: Pearl
description: "Bright and composed. Cool porcelain surfaces, blue actions, and a translucent shell."
colors:
  canvas: "#E8EDF5"
  surface: "#F9FBFF"
  ink: "#192638"
  muted: "#4C5D72"
  line: "#78879B"
  primary: "#2454B5"
  on-primary: "#FFFFFF"
  selected: "#DCE8FB"
  on-selected: "#173B80"
  focus: "#1A4CAA"
  warning: "#FFE9C1"
  on-warning: "#653B00"
  danger: "#FBE1E2"
  on-danger: "#8A2033"
typography:
  title:
    fontFamily: 'system-ui, sans-serif'
    fontSize: 28px
    fontWeight: 650
    lineHeight: 1.2
  body:
    fontFamily: 'system-ui, sans-serif'
    fontSize: 16px
    lineHeight: 1.5
  label:
    fontFamily: 'system-ui, sans-serif'
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.4
rounded:
  control: 12px
  overlay: 22px
spacing:
  related: 6px
  group: 12px
  region: 22px
components:
  app-canvas:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
  metadata:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.muted}"
  control-edge:
    backgroundColor: "{colors.line}"
  focus-indicator:
    backgroundColor: "{colors.focus}"
  work-area:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
  primary-action:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
  selected-item:
    backgroundColor: "{colors.selected}"
    textColor: "{colors.on-selected}"
  warning:
    backgroundColor: "{colors.warning}"
    textColor: "{colors.on-warning}"
  danger:
    backgroundColor: "{colors.danger}"
    textColor: "{colors.on-danger}"
---

# Pearl

## Overview

Use Pearl for a launcher, personal utility, or desktop shell that should feel light and composed. Keep open content quieter than the foreground action. For dense tables or hard sunlight, prefer a quieter opaque or higher contrast baseline.

## Colors

Use cool off-white for the working surface. Put saturated colors inside app icons and reserve cobalt for the primary action. Show selection with a tinted fill and a leading mark. Keep warning and danger colors on the item that needs attention. Use ink for main text and muted for readable secondary text. Offset the focus outline so it borders the canvas, surface, or selected fill instead of the primary fill.

## Typography

Use the platform sans serif. Keep utility text and icon labels at their normal weight. Use the title weight to mark the current workspace rather than every section.

## Layout

Leave breathing room around the workspace. Align rows inside each pane and group actions near the object they affect. On narrow screens, keep the primary action in reach without copying the desktop shelf.

## Elevation & Depth

Use acrylic for the shelf, launcher, or transient overlay where showing the background helps explain its position. Use the opaque surface token behind text and controls when the background changes or transparency is reduced.

## Shapes

Use the larger corner for overlays. Keep controls on the smaller radius so they look distinct from containers.

## Motion & Micro-interaction

Reveal a temporary layer near its point of origin in about 180ms. In reduced motion, show the same change without travel.

## Components

Use **Open** as the primary launcher action. Mark the selected app with an edge or indicator beside its name. Do not use its icon color to show selection or focus.

## Do's and Don'ts

Keep a readable label or mark for selection, focus, and status when they coincide. Check the rendered design at the intended size and in the intended environment. Use native platform behavior when these starting values conflict with it.
