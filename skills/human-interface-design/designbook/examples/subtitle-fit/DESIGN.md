---
version: alpha
name: Subtitle Fit
description: A subtitle cue sheet for reviewing and adjusting copy against decoded picture.
colors:
  paper: "#ffffff"
  panel: "#e8edf0"
  ink: "#19252c"
  muted: "#46565f"
  primary: "#144d77"
  selected-row: "#d7e8f2"
  draft: "#eef5f8"
  reading-warning: "#88391e"
  status-bar: "#253139"
  screening: "#161c20"
  gate: "#272e30"
  aperture: "#080a0b"
  monitor-text: "#e6ecee"
  transport: "#2c3940"
  transport-pressed: "#202a31"
  boundary-current: "#233849"
  timeline: "#e6ecef"
  caption-backing: "#080b0b"
  caption-text: "#ffffff"
  caption-overset: "#ffe1a3"
typography:
  sheet:
    fontFamily: system-ui
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.35
  timecode:
    fontFamily: ui-monospace, SFMono-Regular, Consolas, monospace
    fontSize: 11px
    fontWeight: 400
    lineHeight: 1.35
  cue-draft:
    fontFamily: system-ui
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.35
  compact-draft:
    fontFamily: system-ui
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.15
spacing:
  gate-inset: 6px
  compact-gate-inset: 4px
  strip-height: 37px
  compact-strip-height: 18px
  index-row-height: 28px
  axis-min-width: 720px
  trim-target-width: 26px
  trim-target-height: 44px
rounded:
  tool: 3px
components:
  cue-sheet:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.sheet}"
    height: "{spacing.index-row-height}"
  timing-header:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.muted}"
  selected-cue:
    backgroundColor: "{colors.selected-row}"
    textColor: "{colors.primary}"
  cue-editor:
    backgroundColor: "{colors.draft}"
    typography: "{typography.cue-draft}"
  compact-cue-editor:
    backgroundColor: "{colors.draft}"
    typography: "{typography.compact-draft}"
  status-strip:
    backgroundColor: "{colors.status-bar}"
    textColor: "{colors.monitor-text}"
  program-monitor:
    backgroundColor: "{colors.screening}"
    textColor: "{colors.monitor-text}"
  projection-gate:
    backgroundColor: "{colors.gate}"
    padding: "{spacing.gate-inset}"
  video-aperture:
    backgroundColor: "{colors.aperture}"
  transport-key:
    backgroundColor: "{colors.transport}"
    textColor: "{colors.monitor-text}"
    rounded: "{rounded.tool}"
  pressed-transport-key:
    backgroundColor: "{colors.transport-pressed}"
  current-boundary-key:
    backgroundColor: "{colors.boundary-current}"
  caption:
    backgroundColor: "{colors.caption-backing}"
    textColor: "{colors.caption-text}"
  clipped-caption-count:
    backgroundColor: "{colors.caption-backing}"
    textColor: "{colors.caption-overset}"
  timeline:
    backgroundColor: "{colors.timeline}"
  reading-rate-warning:
    textColor: "{colors.reading-warning}"
  trim-grip:
    width: "{spacing.trim-target-width}"
    height: "{spacing.trim-target-height}"
    rounded: "{rounded.tool}"
  timecode:
    typography: "{typography.timecode}"
---

## Overview

[Open Subtitle Fit in Interface Studio](../index.html#app=subtitle-fit). The study runs from disk without a server. Subtitle editors use it to compare caption copy and timing against picture. The cue sheet, selected draft, and Program answer different questions. **Edit** names the cue whose text and Out can change. **Picture** is the requested frame. **Program** reports the caption on the decoded frame, even when it belongs to another cue.

## Colors

Use opaque paper for the sheet, pale blue for selection, and a leading rule to mark the selected row. Use a 2 px keyboard focus outline in blue (`#2376b0`) on paper and pale cyan (`#a3e4f0`) on the monitor. Use rust and a triangle beside readings above 17 characters per second. Add a heavier lower edge to the corresponding clip. Keep caption line overflow separate. Mark the cut edge of the caption in pale amber and report the clipped count by the draft.

## Typography

Set the cue sheet at 12 px. Align **In**, **Out**, and reading rates on shared columns with monospaced values. Set the draft at 16 px, or 14 px in the compact window. Size the Program caption to 4% of the aperture width, with a 9 px minimum. Use the same caption width and type to measure the selected draft, regardless of which cue is on Program.

## Layout

Place the draft directly after its selected row in the sheet. Put the single large Program monitor alongside it. Keep transport beneath the picture. Put Seek, V1, and EN across both columns below the monitor and sheet. Use one horizontal pixel axis for frame positions, the footage strip, and each cue interval. Show about eight seconds at a time and scroll the timeline horizontally for the rest of the sequence. Use a minimum axis width of 720 px.

At 740 px and below, put the actual picture above the selected draft and timing tracks. Keep Edit, Picture, and Program in the top strip. **Find cues** replaces the work area with the same searchable sheet. Keep the identity strip visible while it is open. Do not expose the covered controls to pointer or keyboard input. **Close** or Escape returns to **Find cues** without a selection or seek. Choosing a result changes Edit and returns to the work area without seeking. Search filters by cue ID or text; it does not select a result.

## Elevation & Depth

Use a matte surround and a narrow inset rim around the footage, with controls outside the aperture. A transport key darkens and loses its outer shadow on press. A pale blue lower rule (`#b7ddff`) marks the current boundary key. Use flat rules and track marks to compare positions. Show the actual silent footage strip. Do not draw a waveform.

## Shapes

Keep the aperture at 16:9 with square corners. Inset the gate by 6 px, or 4 px in the compact window. The Out grip has a 26 × 44 px target around its narrow painted edge. Show a wider, notched edge when Out touches the next cue or the end of picture. Keep the clip body for selection and the ruler for seeking.

## Motion & Micro-interaction

Resolve Out to whole frames without easing. During a drag, preview the last included frame of the provisional range. Release saves the edit for that cue only. Escape, loss of pointer capture, or an inactive window restores the original Out and picture position. Undo restores the recorded cue's Out or text without moving the picture or changing the current selection.

While a new picture frame loads or seeks, show the pending state and hide the caption and boundary highlights. Use the decoded frame to report the active caption. Returning to a minimized window does not start playback. Transport shadow returns over 90 ms, or immediately with reduced motion.

## Voice & Content Strategy

Use **Last cue frame** for the final included frame and **First after** for the first excluded frame. Use **No subtitle** for a decoded gap. If an extension cannot reach the reading-rate limit, label the blocking cue and available frames at its time boundary. **Shorten copy** moves focus to the draft. It does not change timing.

## Components

The duration menu includes an exact one-second preset where available. The Out grip also supports one-frame arrow steps, Home for the one-second minimum, and End for the next cue's start or the end of picture. Grow the selected clip to show more time. Hatch the usable extension on EN and outline that same interval on V1 in amber (`#ffdaab`). If there are too few frames, stop both marks at the limit and show the missing frames at Out.

Use a half-open interval for program captions. At 24 fps, cue 017 spans `14:00–15:00`, so it is on Program at `14:23` and off at `15:00`. After 017's Out reaches 018's In at `17:00`, **First after** shows 018 while Edit still identifies 017. Display up to two caption lines, with the overflow marker directly below the last visible line.
