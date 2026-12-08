---
version: alpha
name: Quiet Paper
description: "Warm and unhurried. Paper whites, ink typography, and a restrained clay accent."
colors:
  canvas: "#F2ECE3"
  surface: "#FFFCF6"
  ink: "#292522"
  muted: "#61554E"
  line: "#87786E"
  primary: "#813C2B"
  on-primary: "#FFFFFF"
  selected: "#F5E1D7"
  on-selected: "#53271D"
  focus: "#8B4130"
  warning: "#FDECC7"
  on-warning: "#654000"
  danger: "#F5DBDB"
  on-danger: "#87242E"
typography:
  title:
    fontFamily: 'ui-serif, Georgia, serif'
    fontSize: 32px
    fontWeight: 650
    lineHeight: 1.2
  body:
    fontFamily: 'system-ui, sans-serif'
    fontSize: 17px
    lineHeight: 1.6
  label:
    fontFamily: 'system-ui, sans-serif'
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.4
rounded:
  control: 7px
  overlay: 12px
spacing:
  related: 8px
  group: 16px
  region: 26px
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

# Quiet Paper

## Overview

Use Quiet Paper for reading, writing, or a personal library. Let the current text or recording carry the screen. Choose a different baseline if fast scanning, dense instrumentation, or high-glare use is the main constraint.

## Colors

Use warm white for the reading or listening area. Set the accent on one action or a small selection marker. Keep text dark enough to read on both the canvas and the surface. Reserve danger color for destructive actions and faults. Use ink for main text and muted for readable secondary text. Offset the focus outline so it borders the canvas, surface, or selected fill instead of the primary fill.

## Typography

Use a locally available serif for a title or sustained prose when appropriate to the language. Use the platform sans serif for controls, durations, and short labels.

## Layout

Give the current document or recording a continuous working area. Separate the library with a heading, a rule, or whitespace. Align titles, timestamps, and durations across rows.

## Elevation & Depth

Use an opaque working area. Give a tactile control a shallow pressed state if it helps signal contact. Keep the library flat, and reserve a shadow for an overlay.

## Shapes

Use small corners on attached controls. Keep the reading area visually continuous rather than outlining each paragraph or item.

## Motion & Micro-interaction

Keep the item and its title in place when playback starts. A control can settle in about 160ms, but the playhead must follow playback time. Remove decorative movement in reduced motion.

## Components

Keep **Play** with the active item. Pair the current position with the duration. Expose an explicit **Recording** or **Paused** label if the interface can record.

## Do's and Don'ts

Keep a readable label or mark for selection, focus, and status when they coincide. Check the rendered design at the intended size and in the intended environment. Use native platform behavior when these starting values conflict with it.
