---
version: alpha
name: Cut room
description: A frame-accurate ripple trim workbench for an Apollo 8 assembly.
colors:
  bench: "#101114"
  rail: "#191B20"
  recess: "#121419"
  monitor-well: "#090B0E"
  monitor-label: "#171B20"
  glass-edge: "#84919A"
  track-bed: "#0C0F14"
  track-lip: "#48505C"
  console-face: "#22262E"
  keycap: "#272D36"
  keycap-pressed: "#14171D"
  matte: "#000000"
  rule: "#343840"
  ink: "#E9ECF2"
  quiet: "#B8BEC8"
  primary: "#E6EBF1"
  saved: "#C9CCD1"
  leader: "#777F8B"
  focus: "#FEFEFE"
  review: "#A6B2C2"
  clip-label: "#282C34"
  title: "#363E4D"
  grip: "#3B424B"
  grip-hover: "#545E6A"
typography:
  body:
    fontFamily: "system-ui, sans-serif"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.4
  project-title:
    fontFamily: "system-ui, sans-serif"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1
    letterSpacing: -0.16px
  frame-role:
    fontFamily: "system-ui, sans-serif"
    fontSize: 10px
    fontWeight: 400
    letterSpacing: 0.35px
  clip-label:
    fontFamily: "system-ui, sans-serif"
    fontSize: 11px
    fontWeight: 400
    lineHeight: 19px
  timecode:
    fontFamily: "ui-monospace, Menlo, Consolas, monospace"
    fontSize: 12px
    fontWeight: 400
  readback:
    fontFamily: "ui-monospace, Menlo, Consolas, monospace"
    fontSize: 11px
    fontWeight: 400
  command:
    fontFamily: "system-ui, sans-serif"
    fontSize: 12px
    fontWeight: 600
spacing:
  target: 44px
  leader-band: 16px
  title-lane: 24px
  picture-lane: 72px
  compact-picture-lane: 60px
  short-incoming-picture: 28px
  monitor-width: 960px
  frame-gap: 2px
  caption-row: 29px
  compact-caption-row: 38px
  readback-row: 18px
  track-gutter: 72px
  compact-track-gutter: 24px
rounded:
  command: 4px
components:
  workbench:
    backgroundColor: "{colors.bench}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
  monitor-well:
    backgroundColor: "{colors.monitor-well}"
  picture-monitor:
    backgroundColor: "{colors.matte}"
    width: "{spacing.monitor-width}"
  picture-glass-rim:
    backgroundColor: "{colors.glass-edge}"
    height: 1px
  picture-caption:
    backgroundColor: "{colors.monitor-label}"
    height: "{spacing.caption-row}"
  compact-picture-caption:
    backgroundColor: "{colors.monitor-label}"
    height: "{spacing.compact-caption-row}"
  leader-band:
    backgroundColor: "{colors.rail}"
    height: "{spacing.leader-band}"
  seam-leader:
    backgroundColor: "{colors.leader}"
  sequence-ruler:
    backgroundColor: "{colors.track-bed}"
    height: "{spacing.target}"
    textColor: "{colors.quiet}"
    typography: "{typography.readback}"
  ruler-baseline:
    backgroundColor: "{colors.rule}"
    height: 1px
  track-lip:
    backgroundColor: "{colors.track-lip}"
    height: 1px
  picture-track:
    backgroundColor: "{colors.recess}"
    height: "{spacing.picture-lane}"
  compact-picture-track:
    backgroundColor: "{colors.recess}"
    height: "{spacing.compact-picture-lane}"
  picture-clip-label:
    backgroundColor: "{colors.clip-label}"
    textColor: "{colors.ink}"
    typography: "{typography.clip-label}"
  title-track:
    backgroundColor: "{colors.recess}"
    height: "{spacing.title-lane}"
  title-clip:
    backgroundColor: "{colors.title}"
    textColor: "{colors.ink}"
  unused-source:
    backgroundColor: "{colors.clip-label}"
  short-incoming-picture:
    height: "{spacing.short-incoming-picture}"
  source-thumbnail:
    backgroundColor: "{colors.clip-label}"
  grip:
    backgroundColor: "{colors.grip}"
    width: 14px
    height: 28px
  grip-hover:
    backgroundColor: "{colors.grip-hover}"
  grip-focus-frame:
    backgroundColor: "{colors.focus}"
    width: 20px
    height: 36px
  grip-hit-area:
    width: "{spacing.target}"
  current-cut:
    backgroundColor: "{colors.primary}"
    width: 2px
  saved-cut:
    backgroundColor: "{colors.saved}"
    width: 1px
  sequence-playhead:
    backgroundColor: "{colors.review}"
    width: 1px
  command-rail-face:
    backgroundColor: "{colors.console-face}"
  command-key:
    backgroundColor: "{colors.keycap}"
    textColor: "{colors.ink}"
    typography: "{typography.command}"
    rounded: "{rounded.command}"
    height: "{spacing.target}"
  pressed-command-key:
    backgroundColor: "{colors.keycap-pressed}"
  apply-trim:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.bench}"
    typography: "{typography.command}"
    rounded: "{rounded.command}"
    height: "{spacing.target}"
---

# Cut room

## Overview

The [study](../cut-room.html) opens on the Apollo 8 assembly. **Trim…** expands Earthrise's outgoing edge in place. The two-up monitor compares the last retained Earthrise frame and the first titled Lunar farside frame. The outgoing cut is the only editable edge.

[Interface Studio](../index.html#app=cut-room) supplies the window title and gallery navigation. The standalone page keeps its own masthead and media links. The sample uses silent NASA photographs of [Launch](https://www.nasa.gov/image-detail/amf-s68-56050/), [Earthrise](https://www.nasa.gov/image-detail/amf-as08-14-2383/), and [Lunar farside](https://science.nasa.gov/3d-resources/moon-lunar-far-side/).

## Colors

The cool bench surrounds black picture apertures. Frame roles and timecodes sit on opaque labels below the pictures. A bright solid edge and a one-sided bracket identify the trim. A faint dashed edge marks the saved cut. The playhead has a gray-blue triangular tip, and keyboard focus has a white outline. The cues remain distinct in grayscale.

## Typography

The project name is 16 px. Frame roles use uppercase letters with 0.35 px tracking. The ruler and readbacks use fixed-width digits. Frame labels identify the shot. The adjacent timecodes identify its position in the sequence.

## Layout

The assembly opens with one Program picture paused on the last retained Earthrise frame. V1 is continuous, with the V2 title attached above Lunar farside. **Trim…** sits below the selected Earthrise edge, apart from the ruler and playhead.

In trim, the upper row contains Launch, Earthrise, and the dim unused Earthrise tail. A lower row contains Lunar farside and its attached V2 title. The two equal 16:9 apertures share a fixed seam at frame 72. A short elbow connects the seam to the moving OUT edge. Both modes use the same 144-frame ruler. At narrow widths, the ruler labels show even seconds.

Launch occupies `[0, 18)`, Earthrise `[18, C)`, the unused source `[C, 96)`, and Lunar farside and V2 `[C, C + 48)`, where `C` is the draft cut. The current and saved readbacks sit on separate rows between the upper and lower strips. The unused count sits past the fixed source endpoint, even when the tail has no width.

In Studio, the picture pair scales to leave room for the full timeline and command rows. During review, the Program caption may extend past the image edges so the clip name and timecode stay readable. The caption does not change the image size or ruler.

At 390 px and narrower, each caption reserves two lines in a 38 px row. The shot name and timecode share the first line. **Last frame** and **First frame** stay visible on the second line. **Source skim** replaces the outgoing role without changing the row height.

At 320 × 360 px inside Studio, two 8 px margins and two 24 px gutters leave a 256 px ruler with its center at x = 160 px. Expanded trim has a 24 px caption, an 8 px leader, a 44 px ruler, a 44 px OUT strip, two 12 px readbacks, and a lower strip made of a 16 px title and a 28 px picture row. The two command rows stay at least 44 px high. Narrower windows wrap the controls. Shorter windows scroll vertically.

The short incoming strip draws its label over the bottom of the thumbnail rather than reserving a separate header.

The compact transport shows **Play** or **Stop** without shortening its accessible name. The length readouts stack beside the review controls. The trim commands retain their full labels.

## Elevation & Depth

Light from above and left catches a one-pixel glass edge outside each square aperture. The surrounding well stays dark in both the two-up comparison and sequence review. Keep reflections and shadows outside the pictures so the last retained and first incoming frames remain comparable. Reduced transparency substitutes a solid rim. Forced colors use a system outline.

The ruler opens into a recessed track bed. The unused tail shows dim 16:9 crops fitted into their original cells within the OUT strip. The raised command rail sits below the timeline. The cut and saved markers have no shadow.

## Shapes

The 2 px current cut has a left-facing bracket. Its 14 px face sits inside a 44 px wide hit area on V1. The saved cut is a 1 px dashed line at its own frame position. The review head has a triangular tip. The white keyboard focus frame stays around the cap on the outgoing side. It does not cover the incoming label.

## Motion & Micro-interaction

The grip, outgoing crop, and V1 and V2 bounds update on each complete frame step without a transition. The incoming crop and Launch do not change during trim. The grip brightens on hover or focus. While held, it fills with the cut color and drops its outer shadow. Command keys lose their raised shadow on press without moving the hit area. **Apply trim** changes its text and fill together without a transition. Other keys may change their fill and shadow over 90 ms. Reduced motion removes the transitions. Playback starts only through the transport, and its first frame is frame zero.

Changing to another Studio window or hiding Cut room stops playback, source skim, and ruler review. An unfinished trim drag returns to its starting draft. The retained draft, saved cut, and Undo history stay in the window. Returning to the window does not restart playback or move focus into the work area.

In an embedded window, applying, discarding, or undoing an edit returns focus to the trim grip or, in the assembly, to **Trim…**. Switching windows does not scroll the work area.

## Voice & Content Strategy

The cut readback shows **OUT** and the sequence timecode. A draft adds the signed frame difference and the **Saved** timecode. Transport shows **Saved length** and, when different, **Preview**. The source endpoint shows the unused frame count, including `0 f` when the tail has no width.

## Components

- **Edit point.** Selecting the normal bracket does not move the cut. **Trim…**, Enter or Space on that button, and a double-click on the bracket open the same trim. Closing stays unavailable while a draft differs from the saved cut.
- **Picture pair.** Earthrise shows the frame before the cut. Lunar farside shows source frame zero with the title. Its sequence timecode equals the cut.
- **Sequence ruler.** The 44 px scrub target reviews the current assembly without moving or saving the cut. Review returns to the mode it started in.
- **V2 title.** A lighter bar with a title glyph starts over Lunar farside's leading edge. It has no separate trim target.
- **Source strip.** Mouse skim temporarily replaces the outgoing picture with a used or unused Earthrise frame. Leaving the strip restores the last retained frame.
- **Trim commands.** **Apply trim** saves the draft. **Undo** restores the previous saved boundary once in either mode. Escape exits review first, discards a changed draft next, and closes clean trim last. Pointer cancellation restores the start of the drag instead.

## Do's and Don'ts

The cut, saved marker, source endpoint, and review head share one scale. Keep their marks at the actual frame positions. Give the readbacks separate rows rather than moving the marks apart. The assembly has no duplicate sequence strip.
