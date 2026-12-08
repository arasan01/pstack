---
version: alpha
name: Daylight Field
description: "Direct and sturdy. Bright opaque surfaces, dark text, and strong control edges for use on the move."
colors:
  canvas: "#EDEFE8"
  surface: "#FFFFFF"
  ink: "#172219"
  muted: "#435248"
  line: "#6A796F"
  primary: "#195838"
  on-primary: "#FFFFFF"
  selected: "#DCEEDF"
  on-selected: "#174529"
  focus: "#144A30"
  warning: "#FFF0CC"
  on-warning: "#624000"
  danger: "#FCE0D9"
  on-danger: "#8C251B"
typography:
  title:
    fontFamily: 'system-ui, sans-serif'
    fontSize: 27px
    fontWeight: 650
    lineHeight: 1.2
  body:
    fontFamily: 'system-ui, sans-serif'
    fontSize: 17px
    lineHeight: 1.5
  label:
    fontFamily: 'system-ui, sans-serif'
    fontSize: 15px
    fontWeight: 600
    lineHeight: 1.4
rounded:
  control: 8px
  overlay: 12px
spacing:
  related: 8px
  group: 16px
  region: 24px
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

# Daylight Field

## Overview

Use Daylight Field for a handheld tool that gets brief glances or is used in bright light. Make the work item and next action easy to find even when shadows, saturation, or small detail are hard to see.

## Colors

Use white and a slightly darker canvas. Draw necessary control edges with line. Keep green for the primary action. Mark completed work with its own check and label instead of implying that every green control is complete. Use ink for main text and muted for readable secondary text. Offset the focus outline so it borders the canvas, surface, or selected fill instead of the primary fill.

## Typography

Use the platform sans serif and mixed case. Keep values, units, and the object they describe together. Increase the type size before relying on a stronger tint.

## Layout

Keep the active item and the next action in the initial view. Leave room around touch targets. Use the host touch target size and check reach before placing primary and destructive controls beside each other.

## Elevation & Depth

Use solid fills and edges. Do not put controls over photos or require shadows to distinguish adjacent regions.

## Shapes

Use compact corners for scan and entry controls. Do not turn repeated rows into pills.

## Motion & Micro-interaction

Confirm the result where the action occurred. Keep a local press transition to about 100ms. Do not animate a list reordering until the user can see which item changed.

## Components

Put **Confirm** beside the item it affects. Keep a separate readable exception message at the item when a scan fails.

## Do's and Don'ts

Keep a readable label or mark for selection, focus, and status when they coincide. Check the rendered design at the intended size and in the intended environment. Use native platform behavior when these starting values conflict with it.
