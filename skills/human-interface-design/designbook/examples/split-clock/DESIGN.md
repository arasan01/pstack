---
version: alpha
name: Lap Instrument
description: Split Clock theme for reading source video, official time, measured laps, and a separate pace study.
colors:
  primary: "#A8CCF5"
  on-primary: "#151E30"
  workspace: "#17171B"
  transport: "#15151A"
  video-bed: "#08090B"
  field: "#292930"
  ink: "#E5E6EB"
  metadata: "#B6B7C0"
  source-time: "#F6F5FA"
  official-time: "#ABC9F1"
  results: "#1B1B20"
  header-unit: "#B1B0BB"
  amber: "#FFBE52"
  selected: "#332B20"
  selected-ink: "#FFE2AB"
  playhead: "#FAFCFF"
  warning-text: "#FFC9BB"
  warning-background: "#292025"
typography:
  shell:
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    fontSize: 14px
    lineHeight: 1.4
  timing:
    fontSize: 13px
  source-time:
    fontSize: 15px
    fontWeight: 680
    fontFeature: '"tnum"'
  result-head:
    fontSize: 11px
    fontWeight: 550
  unit:
    fontSize: 9px
  aligned-value:
    fontFeature: '"tnum"'
spacing:
  field-min: 32px
  play-control: 40px
  lap-identity-min: 68px
  compact-mark-min: 40px
rounded:
  field: 5px
  lap-button: 0px
components:
  timing-workspace:
    backgroundColor: "{colors.workspace}"
    textColor: "{colors.ink}"
    typography: "{typography.timing}"
  video-stage:
    backgroundColor: "{colors.video-bed}"
  timing-field:
    backgroundColor: "{colors.field}"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
  timing-label:
    textColor: "{colors.metadata}"
  playhead:
    backgroundColor: "{colors.playhead}"
  active-mark-mode:
    backgroundColor: "{colors.amber}"
    textColor: "#281E12"
  save-analysis:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.field}"
  source-time:
    backgroundColor: "{colors.transport}"
    textColor: "{colors.source-time}"
    typography: "{typography.source-time}"
  official-time:
    backgroundColor: "{colors.transport}"
    textColor: "{colors.official-time}"
  result-unit:
    backgroundColor: "{colors.results}"
    textColor: "{colors.header-unit}"
    typography: "{typography.unit}"
  selected-lap:
    backgroundColor: "{colors.selected}"
    textColor: "{colors.selected-ink}"
    rounded: "{rounded.lap-button}"
  warning:
    backgroundColor: "{colors.warning-background}"
    textColor: "{colors.warning-text}"
---

# Split Clock · Lap Instrument

## Overview

The [Split Clock example](experience/index.html) runs in Interface Studio. A swim coach marks race events in a video, checks a lap, and compares the lap time with a pace target. Source time identifies a video frame. Race elapsed time depends on the start mark. The official finish time comes from the race record. Applying the plan changes none of these three readouts. The bundled race and technique clips are original local fixtures.

Keep the video and measurements on adjacent dark panels. Translucent edge controls leave the center of the picture available for inspection. Use amber on the active lap and turn or finish marks. Use the white playhead to locate the source frame. Reserve pale blue for the principal save action and keyboard focus.

## Colors

Give **Save** a pale blue fill with dark ink. Keyboard focus uses the same blue as a 2 px outline with a 2 px offset. The ruler uses `:focus-within` with a separate 3 px outline offset. Lap buttons use a 2 px inset outline so the scroll area does not clip it. An amber rail, a warm row fill, and a pressed lap button mark the selected lap. The selected ruler mark is taller than the other marks. A separate white playhead shows the source position.

Keep the official result labeled **Official**, even though its text is tinted blue. Its CSS color pair on the transport has a calculated contrast of 10.71:1. The unit style on the results panel has a calculated contrast of 8.00:1 against the base panel fill. The warning strip pairs a left rule with text. An invalid pace field gets a tinted border and a correction message. See [timing styles](experience/timing.css) (`.sc-time`, `.sc-ruler`, `.sc-marker-strip`, `.sc-active-lap`, `.sc-status.sc-warning`).

At 390 × 844, the independent Chromium and WebKit retest applied `31.0` for the 150 m lap of **Harbor Invitational**, then tried `40.0` with **Apply** and with Enter. On both attempts, rejection returned focus to the invalid field and showed the complete correction above the [persistent tabs](experience/app.css) without another scroll. The applied pace, playhead, and official time did not change.

**Acceptance criterion.** Repeat both input paths at 390 × 844. Pass when the input and the complete correction text are visible above the tabs immediately after rejection, without another scroll. The previous applied plan, playhead, and official time must remain unchanged.

## Typography

Use the shell's system sans-serif stack. The timing view uses 13 px. The source time is the largest transport readout at 15 px and weight 680 on wide screens, and 13 px at container widths of 650 px or less. Race and official or practice time remain separate subordinate rows. Use tabular numerals for transport, lap results, and pace readouts. Keep units beneath the 11 px result headings in 9 px text, and right-align the result columns. Keep lap distance and lap number together. Keep approximation marks next to numeric estimates. See `.sc-time`, `.sc-timing table`, and `.sc-pace-values` in [timing styles](experience/timing.css).

## Layout

At wide widths, put timing actions at the video edges and leave the center available for the swimmer and the lane. Place the scrubber and three time readouts below the video, then the lap results and the separate pace study. Keep the selected lap, applied plan, and official time distinct.

At a timing container width of 650 px or less, place the mark commands in a row below the video. Reduce the number of ruler tick labels, not the precision of its time readouts. The table scrolls across columns and retains its first column. The pace readout and controls stack. At 400 px or less, swimmer identity uses 12 px text with 10 px metadata. Long video identities can truncate in the header. Use Gallery to read the full identity.

## Elevation & Depth

Separate the video, transport, results, and annotation panels with rules, not individual cards. The annotation panels and table headers use the `#3b3b45` rule. The video header gradient and translucent edge controls are limited to the footage. The result table uses a sticky left identity column. No row uses a shadow to indicate selection.

## Shapes

Use a 40 px circular Play control and 5 px corners for timing fields and ordinary controls. Keep lap buttons square so the selected row's 3 px leading rule meets the table edge. The 2 px white playhead and triangular tip identify the source position. Keep timeline marks at different heights by type and provide the explicit annotation selection outside the timeline.

## Motion & Micro-interaction

The [timing implementation](experience/timing.js) updates the ruler during playback and stops its frame updates on pause. Ruler scrubbing and exact seek change the frame directly. The plan and selected-lap cues do not depend on a transition. The timing styles have no dedicated reduced-motion rule. The source footage can include a starter strobe used as measurement evidence. Use pause, exact seek, or frame-step to inspect it without continuous replay. This specification makes no reduced-motion or flash-safety claim for the footage.

## Voice & Content Strategy

Use **Official**, **Analysis**, **Race**, and **Even plan** for distinct values. Keep elapsed and section differences signed and labeled, with seconds beside each value and **s / 50 m** beside the target. A positive section difference can coexist with a negative elapsed difference. Say that the official time is unchanged after applying the study plan. Do not label a simulated or practice result as an official finish.

## Components

| Component | Current implementation |
| --- | --- |
| Video transport | [Timing view](experience/timing.js) (`data-ref="source"`, `elapsed`, `reference`) with `.sc-scrub-strip`, `.sc-ruler`, and `.sc-time` in [timing styles](experience/timing.css). Source, elapsed race time, and reference finish are separate lines. |
| Lap results | `.sc-results`, `.sc-table-scroll`, and `.sc-active-lap` in [timing styles](experience/timing.css). The selected 150 m test lap has a 32.30 s lap time. The chosen Turn mark is at source 1:32.40, with 92.4 s of race time in this fixture. |
| Even-pace study | `.sc-pace` in the [timing view](experience/timing.js) and [timing styles](experience/timing.css). The applied 31.0 s target yields a +1.3 s section difference and a −0.6 s elapsed difference at 150 m, with Official 2:03.1 unchanged. The plan's Undo does not undo an annotation. |
| Race comparison | [Coaching views](experience/coaching.js) and `#compare` in [coaching styles](experience/coaching.css). The comparison and practice assignment are separate work areas, not alternate displays of the official time. |

## Do's and Don'ts

Keep the video frame, lap identity, and units available when a coach checks a result. Keep the plan editable outside the result table. Do not recolor all measurements as actions, use editorial display type for time, or give every value equal visual weight.
