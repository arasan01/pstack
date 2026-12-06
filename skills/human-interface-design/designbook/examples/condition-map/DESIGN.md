---
version: alpha
name: Evidence Folio
description: Condition Map theme for inspecting an object photograph and comparing submitted condition reports.
colors:
  primary: "#287F85"
  on-primary: "#FFFFFF"
  ink: "#20272B"
  paper: "#FFFFFF"
  header: "#203B40"
  metadata: "#596369"
  image-action: "#087E85"
  history-current: "#ECEFEF"
  history-current-ink: "#455357"
  changed: "#EEF8F7"
  compare-label: "#196D73"
  draft: "#F4EDDA"
  draft-ink: "#6D521B"
  historical: "#ECEDEF"
  historical-ink: "#4B5359"
  danger: "#94392C"
  dialog-scrim: "#17242866"
typography:
  report:
    fontFamily: '"Avenir Next", Avenir, system-ui, sans-serif'
    fontSize: 13px
    lineHeight: 1.4
  section-title:
    fontSize: 17px
    fontWeight: 620
    lineHeight: 1.3
  history-metadata:
    fontSize: 11px
  category:
    fontSize: 11px
    fontWeight: 650
    letterSpacing: 0.06em
  compare-label:
    fontSize: 10px
  scale:
    fontFeature: '"tnum"'
spacing:
  report-command: 31px
  image-command: 32px
  compact-image-command: 40px
  report-section-inset: 16px
rounded:
  image-command: 4px
  report-section: 10px
  dialog: 9px
components:
  app-header:
    backgroundColor: "{colors.header}"
    textColor: "{colors.on-primary}"
  history-metadata:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.metadata}"
    typography: "{typography.history-metadata}"
  comparison-change-label:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.compare-label}"
    typography: "{typography.compare-label}"
  destructive-command:
    backgroundColor: "{colors.danger}"
    textColor: "{colors.on-primary}"
  dialog-backdrop:
    backgroundColor: "{colors.dialog-scrim}"
  report-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.image-command}"
  image-primary:
    backgroundColor: "{colors.image-action}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.image-command}"
  report-section:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.report-section}"
  history-current:
    backgroundColor: "{colors.history-current}"
    textColor: "{colors.history-current-ink}"
    typography: "{typography.history-metadata}"
  draft-status:
    backgroundColor: "{colors.draft}"
    textColor: "{colors.draft-ink}"
  historical-status:
    backgroundColor: "{colors.historical}"
    textColor: "{colors.historical-ink}"
  changed-field:
    backgroundColor: "{colors.changed}"
    textColor: "{colors.ink}"
---

# Condition Map · Evidence Folio

## Overview

The [Condition Map example](experience/index.html) runs in Interface Studio. A collections technician records an observation at a specific point on a photograph. A reviewer needs to know which image and submitted report support that observation. The photograph, annotation, attached detail image, check, and report version each have a distinct identity.

Give the photograph the largest uninterrupted area in the image editor. Keep its tools on white and use fine rules to group them. Place the image name with its evidence and the date and version with the report. Keep search in the compact header. The editor keeps marks separate from the local source image.

## Colors

Use white and report ink for the work area. The dark header marks app navigation. Teal identifies available report and image actions. White text on the report primary and image primary fills has a calculated contrast of 4.70:1 and 4.85:1, respectively. These are CSS color pairs, not claims about text over photographs.

The report uses neutral gray for the current history row's **This version** badge, cream for **Draft**, and gray for historical and read-only states. The changed value column uses pale teal. Pair the fill with **Changed** beside the field name. Use `#15787f` for report focus and `#096873` for image focus. Both use a 2 px outline with a 2 px offset. The header has its own light focus color, `#b9f7ff`. See [report states](experience/report.css) (`.cm-r-status`, `.cm-r-history-current`) and [comparison rows](experience/handoff.css) (`.cm-h-changed`).

## Typography

Use the app's local sans-serif stack. The object name leads with `clamp(22px, 2.2vw, 30px)`, weight 650, and line height 1.15. The 11 px template label stays above it. Use the 17 px section title for the selected report section. The report body uses 13 px. History rows keep the version or check name above the 11 px date, author, and client. Use tabular numerals for the image zoom readout. Keep version IDs in text. See `.cm-r-title`, `.cm-r-history small`, and `.cmi-scale` in the [report styles](experience/report.css) and [image styles](experience/report-images.css).

## Layout

At wide widths, the report rail uses `clamp(158px, 19.4vw, 302px)`. The report commands sit above the rail and main column. The image editor places the annotation list and fields beside the stage so the mark, its note, and the zoom controls remain visible together.

At 610 px and below, use the report section selector in place of the rail. At an image editor container width of 575 px or less, put the stage before the fields and use 40 px minimum editor button heights. Keep the selected mark and its attachment section in the same scroll flow. The compact comparison keeps two version columns and scrolls inside the dialog. Keep version captions with each photograph after scrolling.

## Elevation & Depth

Use hairlines between history items. The report section has a subtle `0 2px 8px #132b2e08` shadow. Dialogs use `0 14px 42px #13272e39` and a dark scrim. The editor's stage uses a 1 px border on white. The gallery photo frame has a light shadow, but annotations are an SVG layer over the photograph, not a raised control panel.

## Shapes

Use 4 px control corners and 10 px report section corners. In the editor, `.cmi-source` and `.cmi-overlay` share `.cmi-plane`. Mark outlines do not scale with zoom. `.cmi-selected` adds a heavier outline, a dashed box, and handles. Keep the numbered mark and its note name available on variable backgrounds.

On the photo, give the focused annotation a black 6 px backing and a white 2 px stroke, separate from the category stroke and the selection handles. The [image styles](experience/report-images.css) show `.cmi-marker-focus` only on keyboard focus. In the independent Chromium retest at 390 × 844, the rendered black and white measured 21:1. Enter selected **Chip**; Tab moved the focus ring to **Scratch** without changing selection, and Shift+Tab returned focus to **Chip**. The measurements apply to the tested photo and positions.

**Acceptance criterion.** Keep keyboard focus distinct from selection on the photo. Repeat the same keyboard path over light and dark areas. Pass when the focus indicator is visible on the artwork itself and contrasts at least 3:1 with the adjacent photo or with its own contrasting backing.

## Motion & Micro-interaction

The [image editor](experience/report-images.js) schedules overlay redraws with `requestAnimationFrame`. Pan and zoom follow the input without a style transition. Saving, comparing, and switching versions do not depend on animation. There is no dedicated reduced-motion rule in the loaded styles. No motion duration is specified for the camera controls or annotations.

## Voice & Content Strategy

Name the evidence and its status: **Unsaved image edits**, **Historical version**, and **V1 · Intake** say different things. Keep a check row distinct from a submitted report row. Use **Added**, **Removed**, or **Changed** on image comparisons as well as the image label. Do not imply that the local share preview delivered a report to an external recipient.

## Components

| Component | Current implementation |
| --- | --- |
| Image evidence | [Image editor and gallery](experience/report-images.js), `.cmi-stage`, `.cmi-marker`, and `.cmi-detail-photo` in [image styles](experience/report-images.css). The selected overlay points to an observation and its detail images without changing the underlying source. **Save note** and the image editor's **Save** are separate actions. |
| Report history | [Report views](experience/report.js) and `.cm-r-history` in [report styles](experience/report.css). An examination has its own icon and row. Version 2, the examination, and Version 1 have separate entries. |
| Submitted-version comparison | [Comparison renderer](experience/handoff.js) (`comparedFields`, `compareImages`) and `.cm-h-compare-table`, `.cm-h-image-difference` in [handoff styles](experience/handoff.css). Each selected version retains its field values, photos, marks, and captions. Selection and the **Changes only** filter do not edit either version. |

## Do's and Don'ts

Keep the image name, selected mark, note, and submitted version available in the view each belongs to. Publish state from the report workflow, not from the image editor. Use row rules without adding a separate decorative card for each item.

Do not tint the source photograph or put controls over the area the technician needs to inspect.
