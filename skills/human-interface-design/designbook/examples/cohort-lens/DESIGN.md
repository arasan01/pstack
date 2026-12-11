---
version: alpha
name: Violet Evidence
description: An analytics workspace that separates the funnel's total conversion from each step's count and rate.
colors:
  primary: "#6749db"
  primary-ink: "#5737c4"
  on-primary: "#ffffff"
  active-fill: "#efebfc"
  surface: "#ffffff"
  navigation: "#f8f8fa"
  ink: "#25232e"
  muted: "#666273"
  rule: "#e7e5ec"
  control-rule: "#d6d2de"
  plot-focus: "#3e2588"
  detail-fill: "#f8f5ff"
  detail-rule: "#ded3f5"
  overall-row: "#faf9fc"
  series:
    one: "#7954d9"
    two: "#32a78e"
    three: "#de8348"
    four: "#5189d9"
    five: "#e16892"
    six: "#8b9b46"
    seven: "#6075ad"
    eight: "#916848"
typography:
  body:
    fontFamily: -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif
    fontSize: 13px
    lineHeight: 1.43
  report-title:
    fontSize: 21px
    fontWeight: 650
    lineHeight: 1.24
    letterSpacing: -0.025em
  report-title-compact:
    fontSize: 17px
    fontWeight: 650
    lineHeight: 1.24
    letterSpacing: -0.025em
  evidence-title:
    fontSize: 14px
    fontWeight: 650
  evidence-value:
    fontSize: 11px
  evidence-detail:
    fontSize: 10px
    fontWeight: 400
rounded:
  event-number: 3px
  filter: 4px
  control: 6px
  plot: 7px
  dialog: 12px
spacing:
  query-gap: 8px
  evidence-gap: 13px
  results-gutter: 16px
  compact-results-gutter: 10px
components:
  save-button:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.control}"
  save-button-hover:
    backgroundColor: "{colors.primary-ink}"
    textColor: "{colors.on-primary}"
  project-navigation:
    backgroundColor: "{colors.navigation}"
  query-control:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
  selected-query-control:
    backgroundColor: "{colors.active-fill}"
    textColor: "{colors.primary-ink}"
  data-table:
    backgroundColor: "{colors.surface}"
  overall-row:
    backgroundColor: "{colors.overall-row}"
  data-caption:
    textColor: "{colors.muted}"
    typography: "{typography.evidence-detail}"
  plot:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.plot}"
  selected-result:
    backgroundColor: "{colors.detail-fill}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    typography: "{typography.body}"
---

# Cohort Lens

## Overview

Violet Evidence describes the [Cohort Lens example](experience/index.html) in Interface Studio. The reports, events, and destinations use local fixtures.

A product analyst checks whether equal conversion rates represent comparable samples. Give chart and table one flat reading area. Use the Query pane for the conversion window, breakdown, and event order. Keep the counts close enough to the rates that a percentage is never the only evidence.

## Report navigation

Recent and pinned reports show live previews from the boards. Keep the chart and table on one plane and align a series across them on inspection. Keep project scope, saved queries, Board navigation and separate denominators. From `experience/index.html`, open First purchase by keyboard or pointer and compare Email with Organic, including at 320px.

## Colors
+
+Light mode uses white reports and pale navigation. Dark mode uses graphite surfaces and lighter violet text for active controls. Keep series colors, heat scales, and recorded storefronts unchanged so switching modes does not change the comparison.

`@experience/base.css` assigns violet to primary actions, active controls, and the normal 2px keyboard outline. A rule, not a shadow, separates the white results area from the muted navigation. `@experience/reports.css` adds a violet inset rule and fill to the active mark in the table. SVG marks use a 2.5px stroke for hover or selection and a 3.5px stroke for keyboard focus. When a series is hidden, the legend strikes through its name and dims its dot.

The series palette belongs to the data. `plotRows` and `color` in `@experience/reports.js` assign the same index across related marks and legend items. Do not make a hue a permanent alias for a channel or for good or bad conversion.

## Typography

The default 13px system stack is for chrome and settings. The report title is 21px at wide widths and 17px at 760px or less. The chart heading and Data heading are 14px. The data table uses tabular 11px values; a step rate or drop-off line uses 10px text under its count. Keep the 10px SVG bar captions separate from the 9px secondary rate where there is room for both.

## Layout

At wide widths, `.cl-report-work` puts results to the left of a `minmax(232px, 282px)` Query/Chart column. Results contain the date controls, legend, chart, selected result, and Data table in that order. At 1100px or less, the Query column is 228px wide. At 760px or less, the Query column moves below the results, **Query** and **Results** jumps appear, and navigation moves behind a compact control.

In the compact layout, the plot and Data table scroll in `.cl-report-scroll`. The table pins the series name and **Total conv.** so both stay beside the step data during horizontal scrolling. The compact chart keeps its own plot width rather than shrinking all the rate labels to fit.

## Elevation & Depth

Keep `.cl-report-plot`, `.cl-report-evidence`, and `.cl-report-query` flat and separated by 1px rules. `.cl-report-drill` uses a lavender fill and rule, not a drop shadow. The action dialog uses `0 16px 55px #25203233` with a `#211c3b32` scrim. The compact navigation overlay uses `0 10px 30px #30294025`.

## Shapes

Use 6px corners for controls and 3px corners on bar ends and ordered-event badges. Legend dots are 8px circles. A single horizontal rule separates the chart from the result table. Hovering or focusing a mark outlines its counterpart without selecting it.

## Motion & Micro-interaction

The funnel does not animate marks on a query change or on selection in the experience source. The reduced-motion rule in `@experience/base.css` forces `scroll-behavior: auto`. Selection opens a labeled detail area with the result and matching-record actions. Clearing that selection does not itself reset the conversion window.

## Components

**Funnel Steps.** The **Checkout health → First purchase** report uses **Product Viewed → Add to Cart → Purchase Completed**. In the seed data, the report covers 30 days and counts unique users within a 7-day conversion window. Email reaches `4 → 4 → 2` and Organic reaches `120 → 80 → 60`. Both have 50% total conversion. At the last step, Email is `2 / 4` or 50%, and Organic is `60 / 80` or 75%. The final bar uses the configured denominator. The caption next to the bar always uses the number of users who reached the previous step. Choosing the previous-step option changes the last bar's rate without changing total conversion.

**Data and exact evidence.** `rateCell`, `table`, and `markTitle` in `@experience/reports.js` produce the plotted rates, table labels, and accessible mark names. In **Funnel Steps**, the table places **Total conv.** beside the counts and step rates. For the total rate, the denominator is the number of users who reached the first event of the selected pair. For the step rate, it is the number who reached the immediately preceding event. Do not show an unavailable ratio as `0%`. At both checked widths, the final Organic result's hover title, accessible name, and selected-result detail report 60 users reached, 75% from the previous step (60 of 80), and 50% from the first step (60 of 120). All three include both denominators even when the plot uses only one.

## Do's and Don'ts

- Keep the total rate, step rate, and user count labeled. The legend only changes plotted visibility; do not use it to remove a cohort from the query.
- At narrow widths, keep the cohort name and total rate visible while comparing the last step. Check rate labels at their actual rendered size.
