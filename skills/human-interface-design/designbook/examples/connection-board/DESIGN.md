---
version: alpha
name: Signal Paper
description: Phone-first rail journey with an arrival, a walking transfer, and the next departure in one view.
colors:
  primary: '#e80000'
  paper: '#ffffff'
  ground: '#f2f2f2'
  ink: '#161616'
  muted: '#555555'
  rule: '#d9d9d9'
  rail: '#27266d'
  walking: '#0073a4'
  focus: '#0076aa'
  warning: '#fff1d8'
  warning-ink: '#632b00'
  recovered: '#e6f4ec'
  recovered-ink: '#154b2e'
  dark-paper: '#282828'
  dark-ground: '#1b1b1b'
  dark-ink: '#f4f4f4'
  dark-focus: '#86d9ff'
typography:
  decision-title:
    fontSize: 15px
    fontWeight: 490
    lineHeight: 1.16
  arrival:
    fontSize: 18px
    lineHeight: 1.05
    letterSpacing: -0.035em
  departure:
    fontSize: 22px
    lineHeight: 1.05
    letterSpacing: -0.035em
  fact-label:
    fontSize: 11px
    lineHeight: 1.05
  decision-status:
    fontSize: 13px
    lineHeight: 1.22
rounded:
  phone: 36px
  transfer-card: 14px
spacing:
  host-inset: 12px
  transfer-inset: 13px
  map-hit: 44px
components:
  journey-header:
    backgroundColor: '{colors.primary}'
    textColor: '{colors.paper}'
  arrival:
    backgroundColor: '{colors.paper}'
    textColor: '{colors.ink}'
    typography: '{typography.arrival}'
  departure:
    backgroundColor: '{colors.ground}'
    textColor: '{colors.ink}'
    typography: '{typography.departure}'
  tight-transfer:
    backgroundColor: '{colors.warning}'
    textColor: '{colors.warning-ink}'
    typography: '{typography.decision-status}'
  alternative:
    backgroundColor: '{colors.recovered}'
    textColor: '{colors.recovered-ink}'
    typography: '{typography.decision-status}'
---

## Transfer timing

Show the walk and the boarding window together before a delay as well as after one. Use the same minute scale for the walk, departure and missed margin. Float the timetable lookup and nearby actions over the map on translucent material, not the times themselves.

Open Plan in `full-app/index.html`. Keep the red rail identity, route, map gestures, six destinations and accessible delay controls at 320 × 667 and up. Only the departure changes when comparing alternatives.

## Overview

The [Connection Board example](full-app/index.html) runs in Interface Studio and as a standalone local page. Plan, ticketing, and EasyRide use local fixtures. The example does not verify the live service or the exact native checked-in screen.

A traveler at Bern needs to know when the incoming train arrives, which platform to cross to, and whether the next departure is still reachable. The summary, station map, leg rail, and transfer card should all agree on the trip and its times. Leave the arrival in place when comparing an alternative.

In the 13:38–14:56 fixture, Plan and **Your journey** both show a scheduled arrival at Bern at 14:14 and a departure at 14:22. Show the simulated delay and alternative departure only in the journey comparison. Leave the scheduled legs in Plan unchanged.

## Colors

The light phone uses a strong red header above a white summary and quiet gray ground. Dark mode keeps the red header and map artwork but puts light type on charcoal surfaces. The Profile switch changes the preview’s appearance without changing the trip or the contrast preference.

Red distinguishes the express leg from the other train and walking legs. Mark the active leg with a short underline. Use amber for a tight or missed transfer and green for the selected alternative. State the risk or remaining time in words. The keyboard outline is blue on ordinary controls and white in the leg rail. See `.topbar`, `:root[data-appearance="dark"]`, and `.trip-step-rail button:focus-visible` in [the shell](full-app/shell.css) and [journey styles](full-app/trips.css).

## Typography

Use the shell's `-apple-system`, `BlinkMacSystemFont`, `Helvetica Neue`, `Arial`, `sans-serif` stack. In `.trip-pair`, use tabular figures with times on the left and platform labels on the right. Departure figures are 22 px and arrival figures are 18 px. Keep the 11 px labels above the figures so the two rows remain distinguishable without color. The 13 px decision text spells out reach time and boarding margin.

## Layout

The [shell](full-app/shell.css) centers a phone up to 390 px wide in a wider review window. The phone fills the viewport at 430 px and below. Its bottom navigation retains six destinations. Scroll the active pane instead of covering it with controls.

Above 340 px, set the transfer map height to `clamp(137px, 21vh, 186px)`. At 340 px and below, use 132 px for the map height and 30 px for the visible leg rail buttons. In the transfer decision, each map button has a 44 px target and a 35 px disc. In the delayed fixture, the train arrives at 14:22 on 1A–D. The alternative departs at 14:42 on 7, and the traveler can reach that platform at 14:26.

## Elevation & Depth

Keep the arrival and departure inside one 14 px card. Use a walking glyph and a timing line at the join, not two floating cards. In short windows the delay decision text replaces the line to keep the alternative reachable. Lift map chrome and the temporary journey menu over the map. In the wider host, let the phone shadow separate the window from the review host. Remove that shadow in the edge-to-edge phone layout.

## Motion & Micro-interaction

The transfer card and leg rail do not animate time or status changes. In [the journey controller](full-app/trips.js), changing the leg or the delay updates the decision in place. Map drag changes the view, not the selected leg. [Profile](full-app/profile.css) uses 140 ms `ease` on the switch fill and thumb. The reduced-motion CSS removes both transitions.

## Voice & Content Strategy

Use times, platforms, and the train direction before explanatory text. State whether the traveler can board and how much time remains. Label the alternate action with the departure it compares. An offline example must not present its itinerary, inspection text, or receipt as a real service or valid ticket.

## Components

- **Trip summary and leg rail.** The [phone entry](full-app/index.html) hosts the scroll pane `#screen`. In `.trip-step-rail`, each segment names a leg and `aria-current` identifies the inspected leg. The selection mark and focus outline mean different things.
- **Transfer card.** `.trip-arrival` names the incoming train's time and platform. `.trip-departure` names the next service. The step-free control's pressed state is underlined and bold. A positive margin belongs to `.trip-alert.available`; a missed or tight connection remains in the adjacent amber band.
- **Recovery.** In the reopened journey, switching to the 14:42 alternative kept the inbound leg. Compare original changes the departure in the comparison. The delay stays in effect until the separate restore action resets it.

**Acceptance check.** Open the 13:38–14:56 connection in Plan. Expand its legs, then open **Your journey**. At 390 × 844 and 320 × 667, check that both views show the same scheduled legs, including the 14:14 arrival and 14:22 departure at Bern. Select the four-minute step-free route, apply the +8-minute delay and select the 14:42 alternative. The delayed arrival must stay at 14:22 while the boarding margin becomes 16 minutes. Restore the original schedule and check that both the arrival and departure return to their original times.

## Do's and Don'ts

Keep the red header and quiet time evidence. Do not import a purchase banner or a site-wide offer hierarchy. Do not turn the journey into separate dashboard tiles. Do not claim a live ticket or exact native account, Shop, or check-in appearance from a local fixture.
