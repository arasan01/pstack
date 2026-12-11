---
version: alpha
name: Paper Ledger
description: A bookkeeping workspace with separate printed evidence and filing controls.
colors:
  primary: '#132e48'
  on-primary: '#ffffff'
  canvas: '#f6f7f9'
  surface: '#ffffff'
  context: '#edf0f3'
  ink: '#273543'
  muted: '#526477'
  current: '#a43900'
  current-fill: '#fbede3'
  row-selection: '#fbefe3'
  warning: '#ffdf9b'
  warning-ink: '#6b4300'
  ready: '#b3e4d7'
  ready-ink: '#1d5549'
  viewer: '#3c4857'
  print: '#fffefa'
  print-ink: '#111927'
  matching-fields: '#eef0f3'
typography:
  ui:
    fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    fontSize: 13px
    lineHeight: 1.45
  workspace-title:
    fontSize: 22px
    lineHeight: 1.25
  queue-row:
    fontSize: 12px
  filing-badge:
    fontSize: 11px
  print-compact:
    fontFamily: 'ui-monospace, SFMono-Regular, Consolas, monospace'
    fontSize: 14px
    lineHeight: 1.65
rounded:
  control: 4px
  dialog: 7px
spacing:
  queue-cell-y: 8px
  queue-cell-x: 9px
  pair-gap: 15px
components:
  workspace:
    backgroundColor: '{colors.canvas}'
    textColor: '{colors.ink}'
  context-rail:
    backgroundColor: '{colors.context}'
  current-business-route:
    backgroundColor: '{colors.current-fill}'
    textColor: '{colors.current}'
    rounded: '{rounded.control}'
  selected-filing-row:
    backgroundColor: '{colors.row-selection}'
  queue-metadata:
    textColor: '{colors.muted}'
  viewer:
    backgroundColor: '{colors.viewer}'
  matching-details:
    backgroundColor: '{colors.matching-fields}'
  filing-action:
    backgroundColor: '{colors.primary}'
    textColor: '{colors.on-primary}'
    rounded: '{rounded.control}'
    padding: '4px 9px'
  warning-button:
    backgroundColor: '{colors.warning}'
    textColor: '{colors.warning-ink}'
  ready-badge:
    backgroundColor: '{colors.ready}'
    textColor: '{colors.ready-ink}'
    rounded: '{rounded.control}'
    typography: '{typography.filing-badge}'
  paper:
    backgroundColor: '{colors.print}'
    textColor: '{colors.print-ink}'
---

# Receipt Library: Paper Ledger

## Overview

Paper Ledger describes the [Receipt Library example](experience/index.html) in Interface Studio. The documents and connections are local fixtures. The example does not upload documents or connect to a financial service.

The bookkeeper checks the original document against the filing record. The queue identifies the filing record and its state. The paper shows the printed evidence. The inspector shows extracted values and available actions. Keep the three views distinct when the supplier, amount, and date agree but the printed receipt numbers differ.

## Duplicate review

Open on the papers awaiting duplicate review. A bookkeeper can open a pair from `experience/index.html` with the keyboard or pointer. Set the thermal print apart from the dark viewing surface and give the printed time and receipt number room at 320px. Keep the separate filing record, original image controls, review decision and recovery in history.

## Colors
+
+Light mode uses white filing surfaces. Dark mode uses slate surfaces and a burnt orange selection with light text. Keep the same paper, printed ink, and viewer in both modes so the bookkeeper can compare originals without a color shift.

White keeps the queue and inspector readable. The slate viewer makes the edge of the warm paper easy to see. In `@experience/shell.css`, `.rail-row[aria-current]` uses a pale orange fill and darker bold text. The active tab uses an orange underline. The selected queue row has a different, lighter fill in `@experience/queues.css`, while the checkbox shows bulk selection. Navy fills `.button.primary`. Keyboard focus uses a 2px `#185e96` outline, distinct from the `#dae0e5` dividers. The amber `.queue-warning summary` contains an exclamation mark. Filing badges use text as well as color.

## Typography

Use system sans for work headings, columns, fields, and actions. Work headings use 22px text in the wide layout and 18px at the compact breakpoint unless the view defines its own size. Queue rows use 12px text. Right-align amounts and tax and use tabular numerals. The inspector's section titles and field labels are 12px in `@experience/review.css`. `.rv-printed pre` uses monospace at `clamp(12px,1.4vw,20px)` before zoom. At compact width the base size is 14px. Both sizes scale with `--rv-zoom`. Do not style extracted values like printed text.

## Layout

At desktop width, `.business-body` in `@experience/shell.css` gives the business rail 160px and the contextual rail 145px when present. They narrow to 124px at 970px. In `@experience/queues.css`, `.queue-table th, .queue-table td` sets `height: 42px` at default density. Table cells can grow beyond that minimum. The Costs inbox rows with an action button measured 46px at 1440px and 320px wide. The 29px minimum button height, 8px of padding above and below, and 1px bottom border in `@experience/shell.css` account for that result. The table scrolls under sticky headers.

The business rail shows the current business name above **Add documents**. **Overview** is the only overview destination. **Help** sits with the other business rail actions. The account capsule sits at the right of the work heading or detail toolbar. The account menu shows the active account and role, account switching, and **Sign out**. Escape closes the menu and returns focus to the capsule.

Item detail places the document beside the inspector. Duplicate review uses two equal paper bays separated by 15px. The matching fields sit above both papers and the decision sits below.

At 690px and below, open the rails from the current work heading or detail toolbar. Close the drawer at its business name or press Escape. **Back** stays with the work it leaves. Detail uses **Image** and **Item details** panes. Duplicate review shows one paper at a time. **View original** and **View duplicate** change `.rv-comparison[data-rv-mobile]` while the matching fields and decision stay in the review. Use the printed number and time to identify the paper. The amount alone cannot identify it.

## Elevation & Depth

Lines separate the table, rails, and form sections. `.rv-printed` has a small paper shadow inside the slate viewer. Reserve overlay shadows and backdrops for the warning, decision menu, and dialog. The shadow distinguishes the active layer; it does not mark a change to filing state.

## Shapes

Use 4px corners on shell controls and 7px on `.shell-dialog`. The warning is a 22px circle and the print preview stays rectangular. Keep the warning attached to the row it describes.

## Motion & Micro-interaction

On the overview, lift only the paper under the pointer or keyboard focus. Skip the transition for reduced motion. Rotation and zoom change the document view without changing the filing state. In the compact comparison, show one paper at a time. Closing the comparison returns to the invoking paper or queue warning.

## Voice & Content Strategy

Use **Possible duplicate** when flagging an item for review. Ask whether the two papers describe the same purchase. Distinguish **Delete image** from attaching an image to the original. Use **Restore** for the affected item in history. Do not describe the duplicate as confirmed before the bookkeeper decides.

## Components

- **Costs queue.** `.queue-table` and `.queue-warning` in `@experience/queues.css` separate comparison, selection, and review. The warning opens **Review item** for the flagged row in `@experience/queues.js`.
- **Document viewer.** `.rv-paper-window`, `.rv-printed`, and `.rv-paper-tools` in `@experience/review.css` separate paper, viewer, and zoom controls. Locate the original beside `.rv-inspector`, or switch panes at compact width. Zoom does not label or file a receipt.
- **Duplicate review.** `.rv-match-details`, `.rv-pair`, and `.rv-choice` put extracted similarities, printed evidence, and the decision in reading order. `@experience/review.js` supplies the paper switch and the **Yes** disclosure. Escape should return from the disclosure to **Yes**, and closing the review should return to the invoking warning.

## Do's and Don'ts

- Compare the printed receipt number and time before choosing. The shared fields explain why the row was flagged, not whether the flag is correct.
- Keep the filing state near the record and the printed values on the document. Do not recolor the paper to express readiness, selection, or a warning.
- At 320px and at a wide view, check that both identities remain legible and that the decision can be reached without leaving the review.
