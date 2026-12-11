---
version: alpha
name: Cedar Sightlines
description: A booking workspace built around a dark hall map and a separate seat viewpoint.
colors:
  primary: "#161111"
  on-primary: "#ffffff"
  shell-paper: "#fbf8f2"
  shell-ink: "#211b19"
  map: "#050303"
  map-ink: "#171212"
  available: "#ee222e"
  accessible: "#0873a8"
  unavailable: "#2a201f"
  selected-ink: "#9a171f"
  ordered-fill: "#ece2d9"
  viewpoint-ink: "#201816"
  viewpoint-matte: "#211915"
  sightline-label: "#261a16ed"
  order-ink: "#252321"
  order-accent: "#8d1827"
typography:
  map-copy:
    fontFamily: Arial, sans-serif
    fontSize: 14px
    lineHeight: 1.4
  sightline-label:
    fontFamily: Arial, sans-serif
    fontSize: 11px
  price-total:
    fontFamily: Arial, sans-serif
    fontSize: 13px
  order-copy:
    fontFamily: system-ui, sans-serif
    fontSize: 0.95rem
    fontWeight: 400
    lineHeight: 1.45
  hall-name:
    fontFamily: Georgia, serif
    fontSize: 1.1875rem
    fontWeight: 600
    lineHeight: 1.12
rounded:
  seat-card: 8px
  viewpoint: 12px
  price-tray: 28px
  select-action: 999px
  order-action: 2px
spacing:
  card-pad: 12px
  viewport-inset: 11px
  price-gap: 9px
  wide-camera-column: 48px
components:
  booking-header:
    backgroundColor: "{colors.shell-paper}"
    textColor: "{colors.shell-ink}"
  venue-map:
    backgroundColor: "{colors.map}"
    typography: "{typography.map-copy}"
  marker-available:
    backgroundColor: "{colors.available}"
  marker-accessible:
    backgroundColor: "{colors.accessible}"
  marker-unavailable:
    backgroundColor: "{colors.unavailable}"
  marker-selected:
    backgroundColor: "{colors.on-primary}"
    textColor: "{colors.selected-ink}"
  marker-rehearsal-order:
    backgroundColor: "{colors.ordered-fill}"
  viewpoint-scene:
    backgroundColor: "{colors.viewpoint-matte}"
  sightline-label:
    backgroundColor: "{colors.sightline-label}"
    textColor: "{colors.on-primary}"
    typography: "{typography.sightline-label}"
  order-copy:
    backgroundColor: "{colors.on-primary}"
    textColor: "{colors.order-ink}"
    typography: "{typography.order-copy}"
  seat-price:
    typography: "{typography.price-total}"
  hall-name:
    typography: "{typography.hall-name}"
  seat-card:
    backgroundColor: "{colors.on-primary}"
    textColor: "{colors.map-ink}"
    rounded: "{rounded.seat-card}"
    padding: "{spacing.card-pad}"
    width: 205px
  viewpoint:
    backgroundColor: "{colors.on-primary}"
    textColor: "{colors.viewpoint-ink}"
    rounded: "{rounded.viewpoint}"
  price-tray:
    backgroundColor: "{colors.on-primary}"
    textColor: "{colors.viewpoint-ink}"
    padding: 5px 6px 5px 11px
    rounded: "{rounded.price-tray}"
  select-seat:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.select-action}"
  confirm-rehearsal:
    backgroundColor: "{colors.order-accent}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.order-action}"
---

# Seat Plan

## Overview

[Seat Plan](../index.html#app=seat-plan) rehearses a booking for the fictional Cedar Concert Hall. The [standalone experience](experience/index.html) uses the same local fixture. The rehearsal includes seat selection, order review, confirmation, and a receipt. It does not connect to a ticketing service or demonstrate a verified live checkout. It cannot hold real seats, accept payment, or issue valid tickets.

A patron comparing two nearby seats at the same price needs to see the stage from each seat before choosing. Show where the seat is on the map and what the patron can see in the view. Use the cart for the patron's draft selection and the receipt for the confirmed rehearsal order.

## Performance selection

Use a single programme title, dates above performance names and distinct poster art. In the hall, use translucent section labels and camera controls above the timber and velvet. Keep the accessible seat marks, separate map and sightline cameras, full price, explicit selection and rehearsal receipt. At 390 px the date and booking action stay together.

## Colors

Light mode uses warm paper. Dark mode uses charcoal for the programme, seat controls and cart, with pale coral for links and a light seat action. Keep the posters, hall lighting, seat marks and sightline views identical in both modes so patrons can compare the same evidence.

Use the workspace's warm paper, dark ink, and thin rule around booking navigation. The active workspace has a red underline and a heavier label. See `.cedar-nav button[aria-current]` in [app.css](experience/app.css). In `.venue-map` in [venue-workspace.css](experience/venue-workspace.css), the nearly black field separates the timber stage and seat markers. Do not use the marker red for the primary seat action.

On `.venue-mark`, bright red means available and blue groups accessible seat types. A diagonal white stripe denotes a partial view on a regular seat. Accessible partial views use a dashed white rim. Unavailable seats use a dark mark. Selected seats use a white circle with a burgundy check. A pale warm gray square with a `#57483e` border denotes **Rehearsal Order**. In forced colors, the square uses `CanvasText` for its fill and `Canvas` for its border. The map and legend distinguish a confirmed seat from a draft seat by shape, not just by color. See [venue-workspace.css](experience/venue-workspace.css).

The blue 3px focus outline sits 2px outside most venue controls. On the map and virtual-view canvases, `.venue-scene:focus-visible` places it 4px inside the edge. The focus outline is independent of the white rim used for hover or an expanded seat card. Use the burgundy order accent for the cart and order buttons, not for focus.

## Typography

Georgia identifies the hall and performance. The order heading uses Georgia at `clamp(2rem, 4.8vw, 3.2rem)`, 500 weight, with 1.06 line height. Set dates, section and seat names, prices, and commands in sans serif. The venue uses 14px Arial at 1.4 line height. The virtual view title uses `clamp(14px, 1.7vw, 20px)` at 1.15 line height. Its sightline label is 11px. The fee line uses 12px with a 13px emphasized total on wide screens. Cart amounts and receipt totals use tabular numerals and right alignment. See `.cedar-identity` in [app.css](experience/app.css), `.venue-view header h3`, `.venue-sightline`, and `.venue-card-price` in [venue-workspace.css](experience/venue-workspace.css), and `.order-frame` in [order.css](experience/order.css).

## Layout

At wide widths, keep the venue camera dock in a 48px column next to the projection. Anchor the seat card beside the chosen marker. The selected-seat summary can overlap the right edge of the map. Closing the summary leaves the selection intact. In the viewpoint, put the seat identity above the scene, the sightline cue inside its upper-left corner, and the price and action in one tray at the bottom. Open **Lower Balcony Row D, Seat 14** to see the aisle rail and the seat identity without changing the cart. See `.venue-map`, `.venue-seat-card`, `.venue-summary`, and `.venue-view-actions` in [venue-workspace.css](experience/venue-workspace.css).

At 680px or less, put the camera dock below the map. Center the seat card without its pointer and place filters and the selected-seat summary outside the projection. Use a 4:3 viewpoint with a 225px minimum height and wrap the price tray. At 390px, compare the wheelchair cue, fee breakdown, and separate selection action at **Main Floor Row E, Seat 2**. At 660px or less, place the order summary below the seat lines. At 430px or less, move each amount onto the second row of its line. See `.venue-map-controls` and `.venue-view-stage` in [venue-workspace.css](experience/venue-workspace.css) and `.order-seat` in [order.css](experience/order.css).

## Elevation & Depth

Only layers that cover other work add depth. The white seat card casts `0 3px 15px #0007`. The wide summary casts `0 4px 12px #0003`, which the compact layout removes. The virtual view uses a dark backdrop and a white frame around the projected image. Cart and receipt separate groups with rules rather than shadows. The wide receipt places seat lines beside totals without enclosing each ticket in a card.

## Shapes

Use circles for map marks, a small corner radius for the anchored seat card, and a deeper radius for the view frame and action tray. A mark is smaller than its hit region. The black **Select Seat** pill identifies the seat action inside the white tray. Order actions use 2px corners. These geometries distinguish a marker, a view, and an order command. They are not a single radius scale to apply to all controls.

## Motion & Micro-interaction

Camera movement updates the projection in response to input. `.venue-map-controls` moves the map camera. The controls inside `.venue-view` move a separate 3D seat camera. Opening, panning, or closing the viewpoint leaves the map camera and the draft unchanged. See `cameraInput` and `closeInspect` in [venue-workspace.js](experience/venue-workspace.js) for input and focus behavior and [venue-hall.js](experience/venue-hall.js) for the local 3D model. [app.css](experience/app.css) removes workspace animation, transitions, and smooth scrolling for reduced motion. The rehearsal clock changes only when the patron advances it. It is not a live deadline.

## Voice & Content Strategy

Use **Virtual View** to inspect, **Select Seat** to add to the draft, **Seats Selected** for the current performance's draft, and **Rehearsal Order** for a confirmed seat. Keep the performance date visible when seat numbers repeat. The fee breakdown names the ticket price, fee, and combined price. The receipt states that there is no real ticket, payment, or admission. Do not use **reserved**, **held**, or **ordered** without the rehearsal context.

## Components

- **Seat card and virtual view.** `drawInspection`, `drawViewActions`, and `priceControl` in [venue-workspace.js](experience/venue-workspace.js) pair seat identity and sightline with a distinct selection button. A confirmed seat retains its inspectable view when the filters include it. In the card and view, the action is disabled and labeled **Rehearsal Order**. A confirmed seat exposes no eligible price control. Only the explicit action on an available seat adds a draft line.
- **Draft and receipt.** [booking-state.js](experience/booking-state.js) keeps the draft and confirmed orders separate by performance and seat. [order.js](experience/order.js) renders the cart, review, and receipt separately. Confirmation clears the draft and produces a local receipt. Advancing the rehearsal clock affects only the unconfirmed draft. When the hold expires, **Browse released seats** returns the patron to the map. Confirmed receipts remain available.
- **Focus and recovery.** Closing the view returns focus to the originating seat when present, or to a venue fallback. Closing the compact selected-seat summary returns to its trigger. Neither action changes the price, seat, or camera state.

## Do's and Don'ts

- Keep the narrow sightline label and full seat identity visible together. A low viewpoint can be clear or obstructed even when two seats cost the same.
- Do not turn a marker click, viewpoint gesture, or tentative best-available group into a selection.
- Keep the selection action unavailable for a confirmed rehearsal seat. Preserve the square in the map and legend so it remains distinct from the draft check under forced colors.
