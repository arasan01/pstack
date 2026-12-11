---
version: alpha
name: Scan Relay
description: Pick Face theme for verifying a source, placing a pick in its tote, and checking the receiving dock before posting.
colors:
  primary: "#1368AD"
  on-primary: "#FFFFFF"
  header: "#1672BD"
  ink: "#242424"
  muted: "#555555"
  canvas: "#F8F8F8"
  panel: "#FFFFFF"
  neutral-command: "#F0F3F5"
  inspect: "#E2EFF7"
  active-row: "#0877AD"
  receiver: "#EEF5F9"
  error: "#752020"
  error-background: "#F9E7E7"
typography:
  base:
    fontFamily: 'system-ui, sans-serif'
    lineHeight: 1.3
  device-title:
    fontSize: 1.2rem
    fontWeight: 600
  fact-label:
    fontWeight: 600
  operation-prompt:
    fontSize: 0.85rem
  scanner-label:
    fontSize: 0.82rem
  quantity-column:
    fontSize: 0.94rem
    fontFeature: '"tnum"'
spacing:
  header-min: 3.5rem
  scan-min: 2.625rem
  primary-min: 2.75rem
  editor-max: 38rem
rounded:
  scanner: 0px
  action: 0px
  line-detail: 0.33rem
components:
  device-header:
    backgroundColor: "{colors.header}"
    textColor: "{colors.on-primary}"
    typography: "{typography.device-title}"
  device-canvas:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
  neutral-command:
    backgroundColor: "{colors.neutral-command}"
    textColor: "{colors.ink}"
    rounded: "{rounded.action}"
  post-hint:
    textColor: "{colors.muted}"
  selected-row:
    backgroundColor: "{colors.active-row}"
    textColor: "{colors.on-primary}"
  scanner:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.scanner}"
  primary-command:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.action}"
  item-detail:
    backgroundColor: "{colors.inspect}"
    textColor: "{colors.ink}"
    rounded: "{rounded.line-detail}"
  scan-error:
    backgroundColor: "{colors.error-background}"
    textColor: "{colors.error}"
  receiving-confirmation:
    backgroundColor: "{colors.receiver}"
    textColor: "{colors.ink}"
---

# Pick Face · Scan Relay

## Scan target

Group the launcher by warehouse task so operators can find the scanner quickly. On a pick, put the expected bin or SKU in large type beside the scanner. Change that target only when the active line or scan phase changes.

Start at Home in `experience/index.html`. Use the same worklist, menu, blue selection, dock and quantity controls by touch or keyboard at 320 × 667 and up. A rejected code must leave the target intact.

## Overview

The [Pick Face example](experience/index.html) runs in Interface Studio. A warehouse operator checks a pick line against the shelf and SKU, places the quantity in the assigned tote, and checks what arrived at the shipping dock before posting. Give the next action, rejected scan, accepted transfer, and committed inventory change distinct labels and locations.

Use readable text and background colors for each state. Give the current barcode and scan result priority. At wide widths, use the item image to help identify the item. Keep it secondary to the scan field, not styled as a retail tile.

## Colors

Light mode uses white scan fields on a pale canvas. Dark mode separates the scanner, commands and grid with slate surfaces and a bright focus outline. Keep the blue header and selected row in both modes. Use pale red on deep red for a rejected scan in dark mode and blue-gray for a dock receipt.

Use deep blue on the device header and status strip. Keep outbound actions blue and secondary actions neutral. Give the active grid row blue fill, white text, and a dark 3 px inset at its leading edge. Keep context details in pale blue.

For a rejected scan, put dark red text on pale red with a `#9c2424` leading edge. The CSS text pair calculates to 8.88:1. The successful dock notice uses a different pale fill with a blue `#5687a7` leading rule. Its text names the tote, dock, item, quantity, and next step. Use a 2 px `#171717` focus outline on the scanner, separate from the validation cue. Header controls use an inset white outline. See [device styles](experience/handset.css) (`:focus-visible`, `.wh-header`, `.wh-status`), [outbound styles](experience/pick-ship.css) (`.out-error`, `.out-dock`), and [worklist styles](../../../library/records/worklists.css) (`.hid-worklist-selected`).

## Typography

Use the system font at the browser's default size with line height 1.3. Set the mode name at `1.2rem`, weight 600. Item and location facts share a label column and a value column. Give labels weight 600. Do not uppercase free text or remove barcode punctuation. The scanner label uses `0.82rem`; the phase strip uses `0.85rem`. Align grid quantities to the right and use tabular numerals. Keep **Remaining** and the unit visible while the operator enters a quantity.

## Layout

Use a three-row device frame: header, scrollable work area, and status. The main card shows bin, item, open quantity, unit, and source number before the scan. In `.out-work`, place the actions after the task content. Keep the scan control next to its details. Center the quantity editor and limit its width to `38rem`.

The outbound card gains a support column at a container width of `44rem` or more. At `30rem` or less, it drops the optional item illustration and its heading. At `21rem` or less, the directed card facts and scanner footer switch to one column. In the compact wrong-bin state, keep the expected bin, rejected value, focused barcode field, and **Scan Bin** together. At enlarged text sizes, keep the work area scrollable so lower actions remain reachable.

## Elevation & Depth

Use flat scan and quantity panels. The scan field has a 1 px `#747f88` edge. The quantity editor panel uses a 1 px `#5687a7` edge. The selected line details share one unbordered surface above the scanner. Do not use a raised card on hover. A menu backdrop uses `#1116` to separate the command list from the current task.

## Shapes

Use square scan inputs and outbound buttons. The scan input has a `2.625rem` minimum block size. The blue primary command has a `2.75rem` minimum block size. The quantity editor uses the full field width and two equal actions. Use `0.33rem` corners only on the outbound detail block, not on the equipment-style scanner controls. See `.out-scanner`, `.out-primary`, `.out-pair`, and `.out-detail` in [outbound styles](experience/pick-ship.css).

## Motion & Micro-interaction

When the operator scans or confirms, the [outbound workflow](experience/pick-ship.js) updates the phase, message, and focus. When an inquiry closes, the [device navigation](experience/warehouse-home.js) restores the input, selection, and scroll position in the view that opened it. Only launcher icons compress briefly on press. Reduced motion removes the transition. Do not rely on a physical beep or vibration. The example uses a browser input and does not establish how scanner hardware behaves.

## Voice & Content Strategy

Prompt for the next code: **Scan Bin**, then **Scan Item in A-01-01** once the workflow accepts the bin. If a scan fails, show both the scanned code and the expected code. If the tote is unavailable, name the order and assigned tote and state **No placement was recorded**. After unloading, show the dock receipt without calling it a posted shipment. The **Journal** confirmation names the committed result.

## Components

| Component | Current implementation |
| --- | --- |
| Source prompt and scan error | [Outbound workflow](experience/pick-ship.js) and `.out-scanner`, `.out-error` in [outbound styles](experience/pick-ship.css). Scan `A-01-02` on `P00442` to see `A-01-01` requested without advancing the current line. |
| Quantity and tote receiver | [Outbound workflow](experience/pick-ship.js) (`quantityEditor` and **Confirm Tote**) and `.out-editor` in [outbound styles](experience/pick-ship.css). The quantity editor keeps Item, Source No., Bin, Remaining, and Unit of Measure beside the active quantity. Rejecting `TOTE-18` returns to quantity entry and requests `TOTE-17` without recording placement. |
| Dock receipt and post | `.out-dock` in [outbound styles](experience/pick-ship.css), the [outbound workflow](experience/pick-ship.js), and [inventory ledger](experience/warehouse-ledger.js). The dock receipt identifies `TOTE-17` emptied at `SHIP-01` with `C-100: 3 PCS`. The count precedes posting, so the dock receipt is not a shipment result. |
| Inventory inquiry | [Inquiry views](experience/warehouse-stock.js) and [device navigation](experience/warehouse-home.js). An inquiry inspects recorded balances; closing it returns the user to the same working line and draft. |

## Do's and Don'ts

Keep the source evidence and receiver confirmation available at their respective steps. Keep rejection visible near the field and include the exact retry. Do not turn an unloaded tote into a posted shipment badge.
