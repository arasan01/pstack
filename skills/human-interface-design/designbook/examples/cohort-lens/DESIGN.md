---
version: alpha
name: Cohort Lens
description: An acquisition funnel report with a weekly plot and a ranked breakdown that keeps both cohort denominators visible.
colors:
  ink: "#232B26"
  secondary-ink: "#556058"
  paper: "#FFFEFA"
  standalone-ground: "#F4F4ED"
  toolbar: "#F4F5EE"
  separator: "#D9DED5"
  selection: "#EFF2E9"
  baseline: "#818E7E"
  primary: "#46583B"
  mobile: "#994921"
  small-sample: "#765126"
typography:
  heading-compact:
    fontFamily: "system-ui, sans-serif"
    fontSize: 1rem
    fontWeight: 650
    lineHeight: 1.15
    letterSpacing: -0.035em
  value:
    fontFamily: "ui-monospace, SFMono-Regular, Consolas, monospace"
    fontSize: 1rem
    fontWeight: 650
    lineHeight: 1.15
  value-compact:
    fontFamily: "ui-monospace, SFMono-Regular, Consolas, monospace"
    fontSize: 0.875rem
    fontWeight: 650
    lineHeight: 1.15
  fraction:
    fontFamily: "ui-monospace, SFMono-Regular, Consolas, monospace"
    fontSize: 0.75rem
    fontWeight: 400
    lineHeight: 1.15
spacing:
  toolbar-height: 61px
  compact-toolbar-height: 36px
  row-height: 52px
  compact-row-height: 44px
  week-target: 34px
  rank-bar: 2px
rounded:
  control: 4px
  standalone-frame: 6px
components:
  standalone-page:
    backgroundColor: "{colors.standalone-ground}"
  standalone-frame:
    rounded: "{rounded.standalone-frame}"
  workspace:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
  toolbar:
    backgroundColor: "{colors.toolbar}"
    height: "{spacing.toolbar-height}"
  compact-toolbar:
    backgroundColor: "{colors.toolbar}"
    height: "{spacing.compact-toolbar-height}"
    padding: "1px 8px"
  select:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
  week-target:
    height: "{spacing.week-target}"
  selected-week:
    backgroundColor: "{colors.selection}"
  plot-guide:
    backgroundColor: "{colors.separator}"
  plot-zero-rule:
    backgroundColor: "{colors.baseline}"
  compact-subject:
    typography: "{typography.heading-compact}"
  ledger-row:
    height: "{spacing.row-height}"
  compact-ledger-row:
    height: "{spacing.compact-row-height}"
  selected-channel:
    backgroundColor: "{colors.selection}"
  all-rank-bar:
    backgroundColor: "{colors.primary}"
    height: "{spacing.rank-bar}"
  mobile-rank-bar:
    backgroundColor: "{colors.mobile}"
    height: "{spacing.rank-bar}"
  measured-value:
    typography: "{typography.value}"
    textColor: "{colors.ink}"
  compact-measured-value:
    typography: "{typography.value-compact}"
    textColor: "{colors.ink}"
  sample-fraction:
    typography: "{typography.fraction}"
    textColor: "{colors.secondary-ink}"
  small-sample:
    textColor: "{colors.small-sample}"
---

# Cohort Lens

## Overview

Cohort Lens lets growth analysts compare signup rates across acquisition channels and see when a lead emerged. The breakdown shows the sample behind each rate. The weekly plot tracks one channel or the full funnel without removing either cohort.

## Colors

Use warm paper for the work area and a lighter sage tint for the toolbar and table header. The selected row and applied week each have a sage fill plus a separate shape or edge. Use the primary olive for All and the channel selection mark. Draw Mobile in rust. Use `#2459BC` for the keyboard focus outline and brown for the `n<10` notice.

## Typography

Use system sans-serif for controls and names. The compact plot title is 16 px and the compact breakdown heading is 15 px. Align rates and counts on the right in monospace at 16 px, or 14 px in compact ledger rows. Put the fraction below the value. Compact ledger fractions use 11 px, and the compact plot readout uses an 11 px value and 10 px fraction. Wrap channel names rather than truncating them.

## Layout

Above 740 px, put the breakdown on the left and the weekly plot on the right in a 1.12:1 split. At 740 px or less, put the plot, its readings, and the applied date above the scrolling rows. Keep the cohort headings at the top of the table's scroll area. At 440 px or less, use an 8 px horizontal inset, 44 px rows, and a 28 px table header. At 320 × 360 px, show both leading tie rows below the plot. If a window is too short for a useful table viewport, let the document scroll instead of nesting two vertical scrollers.

The plot is 25% of viewport height at wide sizes, clamped between 120 and 220 px. At heights of 420 px or less the wide plot is 90 px. In the stacked layout the plot is 13% of viewport height, clamped between 48 and 105 px. The weekly count scale runs from 0 to 80 signups. The channel count bars use 60 signups as their shared upper bound. Both rate scales run from 0% to 40%. The **All channels** footer is a total, not a rank.

## Elevation & Depth

Use opaque surfaces. A rule separates the plot from the breakdown at wide sizes. At compact sizes, the rule separates the readings from the applied period below. Keep axes and marks flat. No persistent overlay sits above the controls or comparisons.

## Shapes

Draw All with a solid line and square points. Draw Mobile with a dashed line and hollow circles. In **Bars**, set the two bars beside each other on the same baseline. Do not stack Mobile on top of All. In the ledger, use solid and dashed 2 px bars beneath the values. Use a filled diamond for the selected channel in the plot title, the breakdown heading, and the corresponding row. Mark ties with `=` beside the names, separately from selection. Use a distinct 2 px outline for keyboard focus.

## Motion & Micro-interaction

Move whole rows for 155 ms on a rank change. Start from the current visual positions if another command arrives first. Keep a previously visible selected row in the ledger when the applied date changes. Do not move focus away from the date button. Apply the new order without motion when reduced motion is enabled. Stop movement and discard the inspection cursor when the shell makes the app inactive or hidden. Keep the committed report.

Hover or drag in the plot to inspect a week. Show a dashed cursor and label the temporary reading **Inspect**. End inspection on release, pointer exit after hover, or Escape. Use the arrow keys in the date group to inspect a different week. Click a date button or activate it with Enter or Space to apply the week to the breakdown. Show the applied week with a band and underline. The cursor must not move the band, change the table's values, or reorder its rows.

## Voice & Content Strategy

Label the measures **Conversions** and **Conversion rate**. Keep signups and visitors together as a fraction. In rate mode, show `0/2` as **0.0%** and `0/0` as **N/A**. Leave a gap in the line for an undefined rate. Use `n<10` to mark a nonzero sample of fewer than ten visitors. The notice does not report statistical significance. State that Mobile is included in All.

## Components

- **Measure.** Changes the unit of the plot and the breakdown. **Reset report** restores the initial measure, rank, chart view, channel, and date.
- **Weekly plot.** The title identifies the plotted channel. **Lines** and **Bars** change the representation without ranking or filtering. **Clear channel** restores the all-channel plot, keeps the current period and ranking, and returns focus to the cleared row.
- **Breakdown.** Select **All** or **Mobile** in the column heading to rank by that cohort. Position conveys order. Select a row to plot it. The selected name in the breakdown heading returns focus to that row. **Full month** restores only the date scope.

## Do's and Don'ts

- Keep Referral's `9/36` and Affiliates' `1/4` visible together when both Mobile rates are 25.0%.
- Do not add rank numbers, stack overlapping cohorts, or connect the line across a week with no visitors.
