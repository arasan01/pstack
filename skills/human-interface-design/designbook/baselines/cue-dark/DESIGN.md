---
version: alpha
name: Cue Dark
description: "Controlled and precise. Dim neutral surfaces with separate cues for next, live, and warning states."
colors:
  canvas: "#101319"
  surface: "#1B222D"
  ink: "#ECF1F8"
  muted: "#AAB7C8"
  line: "#77869B"
  primary: "#91CBFF"
  on-primary: "#10263F"
  selected: "#293F59"
  on-selected: "#E3F0FF"
  focus: "#D4E9FF"
  warning: "#482F16"
  on-warning: "#FFD499"
  danger: "#4F2630"
  on-danger: "#FFCBD0"
typography:
  title:
    fontFamily: 'system-ui, sans-serif'
    fontSize: 22px
    fontWeight: 650
    lineHeight: 1.2
  body:
    fontFamily: 'system-ui, sans-serif'
    fontSize: 14px
    lineHeight: 1.5
  label:
    fontFamily: 'system-ui, sans-serif'
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.4
rounded:
  control: 5px
  overlay: 9px
spacing:
  related: 4px
  group: 8px
  region: 16px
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

# Cue Dark

## Overview

Use Cue Dark when an operator must read a dense display in a dim room. Keep the next action and current output visible together. The palette does not specify the colors of stage lights, video, or other work shown inside the interface.

## Colors

Keep most panels dark and neutral. Use cool blue for the prepared selection and combine it with a marker. Distinguish live output with a persistent label and position. Use amber for intervention and red for danger. Do not use either as a general decoration. Use ink for main text and muted for readable secondary text. Offset the focus outline so it borders the canvas, surface, or selected fill instead of the primary fill.

## Typography

Use the platform sans serif for names. Use tabular figures for cue numbers, timers, and levels so a changing value does not shift its neighbors.

## Layout

Keep the sequence and current output adjacent. Reserve a stable position for the action that changes output. Align values in a shared column or scale instead of putting each in its own card.

## Elevation & Depth

Keep work areas opaque. Use one shadow under a floating panel. Reserve a physical press effect for a control whose travel helps explain its activation.

## Shapes

Use shallow corners for aligned controls. Group adjacent controls by spacing and a common edge.

## Motion & Micro-interaction

Use about 120ms for local feedback. When the product changes output over time, show its actual progress. Keep current and next labels legible throughout.

## Components

Keep the **GO** action next to the prepared cue and name the current cue separately. Display **Blackout** and its recovery independently of selection. The operator must not infer any of the three from hue.

## Do's and Don'ts

Keep a readable label or mark for selection, focus, and status when they coincide. Check the rendered design at the intended size and in the intended environment. Use native platform behavior when these starting values conflict with it.
