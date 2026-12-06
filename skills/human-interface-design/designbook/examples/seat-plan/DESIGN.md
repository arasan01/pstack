---
version: alpha
name: House seats
description: Inspect the view from a seat, then choose and hold two neighboring seats in a sample theatre.
colors:
  paper: "#FFFEFA"
  ink: "#2E2926"
  muted: "#655E56"
  line: "#D8D2C9"
  floor: "#EEECE5"
  stage: "#DFD2B9"
  wood: "#98675A"
  rail: "#796449"
  action: "#46332D"
  held: "#26594C"
  error: "#8E392E"
  focus: "#29638B"
  budget: "#B7C8BB"
  standard: "#D1B597"
  prime: "#C4988B"
  occupied: "#E0D9CE"
  wine-dark: "#29241F"
  white: "#FFFFFF"
typography:
  performance:
    fontFamily: Georgia
    fontSize: 1.2rem
    fontWeight: 500
    lineHeight: 1.1
  detail-title:
    fontFamily: Georgia
    fontSize: 1.55rem
    fontWeight: 500
    lineHeight: 1.05
  receipt-total:
    fontFamily: Georgia
    fontSize: 1.18rem
    fontWeight: 500
    lineHeight: 1.1
  metadata:
    fontFamily: system-ui
    fontSize: 0.78rem
    fontWeight: 400
    lineHeight: 1.35
spacing:
  chair-width: 36px
  chair-height: 28px
  seat-hit-height: 31px
  booking-action: 32px
  view-action: 38px
rounded:
  button: 5px
  viewer: 8px
  directions: 20px
components:
  performance-bar:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.performance}"
  section-map:
    backgroundColor: "{colors.floor}"
    textColor: "{colors.muted}"
  stage-deck:
    backgroundColor: "{colors.stage}"
  chair:
    backgroundColor: "{colors.standard}"
    textColor: "{colors.ink}"
    width: "{spacing.chair-width}"
    height: "{spacing.chair-height}"
  occupied-chair:
    backgroundColor: "{colors.occupied}"
    textColor: "{colors.ink}"
  draft-chair:
    backgroundColor: "{colors.action}"
    textColor: "{colors.white}"
  held-chair:
    backgroundColor: "{colors.held}"
    textColor: "{colors.white}"
  receipt:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.receipt-total}"
  receipt-warning:
    textColor: "{colors.error}"
    typography: "{typography.metadata}"
  hold-action:
    backgroundColor: "{colors.action}"
    textColor: "{colors.paper}"
    height: "{spacing.booking-action}"
    rounded: "{rounded.button}"
  directions:
    backgroundColor: "{colors.wine-dark}"
    textColor: "{colors.white}"
    rounded: "{rounded.directions}"
---

# House seats

## Overview

[Seat Plan](../index.html#app=seat-plan) helps an occasional theatre guest compare the location, view, and price of two seats before holding them. Use one auditorium model for the section map and the seated view. Inspecting a seat does not select it. Selecting a seat does not hold it.

## Colors

Use warm paper and a pale floor around the timber stage, brass rail, and upholstered chairs. Use sage for £26, tan for £38, and rose for £52. Show amounts in text on the price controls, the seat view, and the receipt. Hatch occupied seats. Use a check and a dark brown fill for the draft, a diamond and deep green fill for the hold, and a separate blue outline for keyboard focus.

Draw a broken warning line when an occupied chair separates the two selected seats. Mark the blocking chair and name it in the receipt. Keep the warning legible with any price filter.

## Typography

Use Georgia for the performance name, seat title, and amounts that anchor the receipt or seat view. Use the system font for row letters, chair numbers, actions, and notes. Keep the stage direction and front row identity readable at the smallest window size.

## Layout

Keep the stage bearing, entrance arrows, and section controls together. On wide windows, place this navigator beside the map. On narrow windows, put it above the price controls and the map. When height is limited, crop the timber apron before hiding seats. Keep the stage bearing and the receipt outside the scrolling map. At 320 × 360 CSS pixels, keep all six B seats, the total, and the hold or release action visible on entry. The map pans locally for the eight-seat rows. Keep row letters at the leading edge while panning. Below the window floor, let the page scroll to the receipt rather than clipping controls.

Place the seat name and **Back to map** above the seated view. Keep the direction controls on the picture and place the price and **Select** below it. If the window is too short to show the full view, let the inspector scroll.

## Elevation & Depth

Draw the chair cushion, back, and arms as distinct parts. Project seat centres, the stage deck, and the rails from the same coordinates in both views. In the seated view, the rail and front chair backs can cover parts of the stage even when those seats are available. The stage lighting makes the set easier to read against the darker house.

Use acrylic only in the header and footer of the seat inspector. The overlap lets the guest recognize the map behind it. Keep the picture, direction controls, price tools, and receipt opaque.

## Shapes

Round cushions and arc the chair backs. The chair fits inside a separate target that extends to the adjacent seat pitch. Apply keyboard focus to the target, not to the upholstery. Keep the target in place through selection, refusal, hold, and release.

## Motion & Micro-interaction

Keep the eye at the inspected seat. Drag, arrow keys, and paired direction buttons turn the view. **Face stage** or Home restores its starting direction. Close the inspector to return to the same seat and map scroll position without selecting it. A resize or a window switch ends an active drag without resetting its angle or the draft.

Extend a new candidate or adjacent line over 140 ms. A hold adds a second line. Remove a stale line when the relationship changes. Skip the line animation when the guest requests reduced motion. The view still tracks direct input.

## Voice & Content Strategy

Use the seat ID in the title and action label, such as **Seat B2** and **Select B2**. Show the shared price as £38 each and the total as £76 for B1 and B2. Describe sampling in both views. The seat view does not guarantee what a venue guest will see, and a hold stays in the current tab without purchase or payment.

## Components

**Section map.** The three stalls share the same stage bearing. A chair opens its own view even if it is occupied or outside the price filter. The filter dims nonmatching available chairs and prevents adding them without moving their positions. Dotted leads show matching available neighbors. A solid line joins adjacent draft seats. Two segments stop at either side of an occupied chair instead of crossing it.

**Seat inspector.** Keep the inspected seat in the title during every turn. Show inventory and selection eligibility in the footer, separate from the room geometry. **Select** adds an eligible seat to the draft and returns to the map. A selected seat can be removed in its inspector or in the receipt.

**Receipt.** Keep the chosen IDs, prices, total, and actions together. Enable **Hold pair** only for two adjacent seats in the same row and section. **Release hold** clears the held pair without changing occupied seats.

## Do's and Don'ts

Do not draw adjacency across an aisle or between rows. Do not infer occupation from a chair back that blocks the view. Do not change the selected seats when a guest inspects a different seat, turns, or closes the view.
