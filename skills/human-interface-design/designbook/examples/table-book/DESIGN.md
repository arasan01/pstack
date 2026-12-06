---
version: alpha
name: Table book
description: A host stand and dining room plan for seating walk-in parties.
colors:
  paper: "#FFFFFF"
  ink: "#222222"
  muted: "#65655E"
  primary: "#002D4E"
  selection: "#EAF1F5"
  floor: "#E5E0D5"
  wood: "#C7B8A0"
  tabletop: "#D6B995"
  occupied: "#32494A"
  shortage: "#774142"
typography:
  section-title:
    fontFamily: system-ui
    fontSize: 19px
    fontWeight: 700
    lineHeight: 1.16
  compact-section-title:
    fontFamily: system-ui
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.16
  party-name:
    fontFamily: system-ui
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.2
  seat-action:
    fontFamily: system-ui
    fontSize: 13px
    fontWeight: 700
    lineHeight: 1.2
spacing:
  desktop-column-gap: 24px
  compact-section-gap: 10px
  record-column-gap: 8px
  compact-side-inset: 12px
  record-min-height: 48px
  compact-record-min-height: 44px
  table-target-min-width: 44px
  table-target-min-height: 44px
  action-min-height: 44px
rounded:
  control: 8px
components:
  waiting-record:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.party-name}"
  party-note:
    textColor: "{colors.muted}"
  selected-record:
    backgroundColor: "{colors.selection}"
    textColor: "{colors.ink}"
  room:
    backgroundColor: "{colors.floor}"
  fixed-furniture:
    backgroundColor: "{colors.wood}"
  occupied-chair:
    backgroundColor: "{colors.occupied}"
  tabletop:
    backgroundColor: "{colors.tabletop}"
  capacity-warning:
    textColor: "{colors.shortage}"
  seat-command:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.paper}"
    typography: "{typography.seat-action}"
    rounded: "{rounded.control}"
---

# Table book

## Overview

In the [Table book study](../index.html#app=table-book), a host checks a waiting party against the room before seating everyone together. The floor plan shows where guests sit and how to reach the table. The records identify each party and carry its notes into service.

## Colors

Keep the host's records and decision row on opaque white. Use dark text and 1 px neutral rules (`#E1DFDA`). Use navy for the seating command, the thicker selected tabletop outline, and dashed chair marks. Reserve slate green for occupied chairs and the party name. Use burgundy for the crossed-out guest symbols and shortage text.

The 2 px blue keyboard outline (`#1556AA`) sits 3 px outside the action or table target. On record rows, inset the outline by 2 px to keep it inside the row.

## Typography

Use 19 px section titles on wide screens and 17 px at compact widths. Set party names at 14 px, with 11 px notes. Use tabular figures for times and party sizes. Set table IDs at 20 drawing units in the furniture SVG. They scale with the tabletop and stay visible in every state.

## Layout

On wide screens, align the waiting and seated records in one column on the entrance side of the plan. Use a 24 px gap between the column and the room. Within both lists, align time, party name, and covers in shared columns. Put the most recently seated party at the top of the seated list.

In the standalone view, stack the waiting list, plan, decision row, and seated list at 780 px and below.

Inside a Studio window at 780 px and below, show the current party, service time, and list counts in a 46 px host stand row. The counts open the existing waiting or seated lists. Selecting a waiting party closes the list and returns focus to the floor plan. Selecting a seated record identifies its table without changing the waiting party.

Keep Seat and seating Undo beside the affected tabletop, in separate hit areas from the furniture. Below 320 px, place both commands immediately below the map and scroll the app document when height is limited.

## Elevation & Depth

Light the dining room from the upper left. Use matte stone for the floor, muted timber for fixed furniture, and a warmer satin finish for the tabletops. A narrow light edge and a close shadow below each tabletop distinguish the movable furniture from the floor. Keep each silhouette in plan view. The shadow does not show the footprint or aisle clearance.

Draw the room wall and door swing in `#797368`, fixed furniture edges in `#8B7B63`, window strokes in `#69847D`, and the dashed approach in `#928777`. A free table shows wood. A proposed table has a pale blue fill and dashed navy outline. An occupied table has a pale slate fill and solid rim. The floor and aisle remain unchanged.

## Shapes

Use a round two-top, a rectangular four-top, and a longer six-top. Each chair outline represents a physical seat. Place one crossed-out guest symbol per missing seat beside the selected table. Maintain a hit area of at least 44 by 44 CSS pixels without overlapping the next table or command. Keep dashed rims, solid seats, backrests, and crossed-out guests distinct in forced colors.

Use a white fill and a `#6E5B47` outline for empty chairs. On proposed chairs, replace the outline with a navy dash.

## Motion & Micro-interaction

The tabletop contact shadow deepens on hover and tightens during a press over 120 ms. The table and its target stay in place. The chair fill, corner radius, and mark opacity change over 160 ms.

On wide screens, the same party row moves between the waiting and seated lists over 280 ms. At compact widths, move the row to the destination immediately. If the destination list is visible, settle the row there from an 8 px lateral offset over 160 ms. Keep other row motion inside its own list so no row travels over the floor plan.

On Undo, cancel active row motion and use the rows' current positions to start the next move. On compact screens, measure those positions within each list. Reduced motion updates chairs and lists immediately. The party name, table ID, and result remain visible without motion.

When the Studio window goes to the background or becomes hidden, stop row motion without changing the data, selection, undo state, or scroll position. Studio owns window focus.

## Voice & Content Strategy

Name the party and table in the accessible seating command, as in **Seat Diaz at T2**. The map button shows **Seat** and the party name. The table edge shows the party size, note, and fit. For an undersized table, show the missing seats and omit Seat. An occupied table can be inspected but cannot seat a second party.

## Components

- **Waiting record.** Show arrival time, name, note, and covers. Mark selection with a leading line. Show `⇢ T2` when T2 is the current party's valid proposal. The party stays waiting until Seat.
- **Walk-in size.** Use a native size selector with a minimum height of 44 px. Keep it next to **Walk-in** and hide it while a named waiting party is selected.
- **Proposed chair.** Use one dashed rim per guest up to the selected table's capacity. Missing seats use crossed-out guest symbols in the table label, not new chairs.
- **Occupied chair.** Use a filled, squared chair with a short pale backrest (`#E2E8E3`). Use the same pale color for the occupied tabletop. Leave unused chairs open and attach the party name to the table.
- **Decision row.** Keep the table ID on the map. Keep the separate **Clear** button below the plan. Escape drops a table preview without changing a party or committed seating.
- **Seated record.** Retain the party name, note, and covers. Show the seated time and table ID. Activating the row focuses the table on the map.
- **Undo.** Show the party name on the button and include the action and table in its accessible name. Keep seating Undo beside the original table after selection changes. Put clear Undo beside its result below the map so it cannot cover a new Seat button for the same table.

## Do's and Don'ts

Keep the windows, walls, and furniture in place as guests arrive and leave. Don't add a card around each table, enlarge the map controls to match their hit areas, or use color as the only difference between a proposed and occupied chair.
