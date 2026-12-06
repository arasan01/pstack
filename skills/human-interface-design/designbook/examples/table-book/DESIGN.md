---
version: alpha
name: Service Slate
description: A charcoal service book that separates table fit, an assigned waiting party, and seated guests.
colors:
  primary: "#326ad8"
  on-primary: "#ffffff"
  chrome: "#222934"
  rail: "#262e39"
  floor: "#191e25"
  floor-assigning: "#151b23"
  control: "#343e4d"
  search: "#232c37"
  search-ink: "#a4b2c4"
  text: "#f1f3f7"
  secondary-text: "#abb6c5"
  table-ink: "#161d29"
  table-available: "#f0f2f6"
  table-booked: "#a9b2bf"
  table-waiting: "#b4bccd"
  table-seated: "#f2a066"
  fit-refusal: "#ffc0b9"
  confirm-paper: "#f7f8fb"
  confirm-ink: "#202738"
typography:
  service-copy:
    fontFamily: -apple-system, BlinkMacSystemFont, system-ui, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.35
  party-name:
    fontFamily: -apple-system, BlinkMacSystemFont, system-ui, sans-serif
    fontSize: 14px
    fontWeight: 650
    lineHeight: 1.35
  table-number:
    fontFamily: -apple-system, BlinkMacSystemFont, system-ui, sans-serif
    fontSize: 0.93rem
    lineHeight: 1.08
  table-status:
    fontFamily: -apple-system, BlinkMacSystemFont, system-ui, sans-serif
    fontSize: 0.64rem
    lineHeight: 1.1
  editor-title:
    fontFamily: -apple-system, BlinkMacSystemFont, system-ui, sans-serif
    fontSize: 18px
    fontWeight: 650
rounded:
  service-control: 4px
  square-table: 0px
  confirm-dialog: 6px
spacing:
  rail-tools: 7px
  search-gap: 6px
  assignment-gap: 4px
  standard-target: 36px
  coarse-target: 44px
components:
  service-chrome:
    backgroundColor: "{colors.chrome}"
    textColor: "{colors.text}"
  guest-rail:
    backgroundColor: "{colors.rail}"
    textColor: "{colors.text}"
    typography: "{typography.service-copy}"
  guest-name:
    typography: "{typography.party-name}"
  guest-note:
    textColor: "{colors.secondary-text}"
  floor:
    backgroundColor: "{colors.floor}"
  floor-assigning:
    backgroundColor: "{colors.floor-assigning}"
  service-button:
    backgroundColor: "{colors.control}"
    textColor: "{colors.text}"
    rounded: "{rounded.service-control}"
  fit-refusal:
    textColor: "{colors.fit-refusal}"
  square-table-available:
    backgroundColor: "{colors.table-available}"
    textColor: "{colors.table-ink}"
    rounded: "{rounded.square-table}"
    typography: "{typography.table-number}"
  table-booked:
    backgroundColor: "{colors.table-booked}"
    textColor: "{colors.table-ink}"
    typography: "{typography.table-status}"
  reservation-title:
    typography: "{typography.editor-title}"
  guest-search:
    backgroundColor: "{colors.search}"
    textColor: "{colors.search-ink}"
    rounded: "{rounded.service-control}"
  active-action:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.service-control}"
  table-waiting:
    backgroundColor: "{colors.table-waiting}"
    textColor: "{colors.table-ink}"
    typography: "{typography.table-status}"
  table-seated:
    backgroundColor: "{colors.table-seated}"
    textColor: "{colors.table-ink}"
    typography: "{typography.table-status}"
  reservation-confirmation:
    backgroundColor: "{colors.confirm-paper}"
    textColor: "{colors.confirm-ink}"
    rounded: "{rounded.confirm-dialog}"
---

# Table Book

## Overview

Service Slate describes the [Table Book example](experience/index.html) in Interface Studio. A host keeps the guest rail and the room geometry in view during a busy shift. The floor shows where a party might fit. The waitlist records who still needs a table, while the seating status records who has been seated. Keep those decisions visible on the same named visit. All bookings in this example are local fixtures.

## Colors

The floor sits below a shallow charcoal chrome. Use blue to identify the active view or command. Do not use it to mark a table as occupied. In `@experience/service-floor.css`, `.sf-table-object` distinguishes white available tables from slate booked or waiting tables and orange seated tables. Waiting and booked fills are close. Keep the **WAIT** or **BOOKED** word on the table and expose the state through the table's accessible name. A blocked table uses a diagonal stripe and **BLOCKED**. Reserve the orange table fill for **SEATED**, not fit or confirmation.

In standard colors, a candidate or inspected table gains a dark inner line and a `#629bff` outer line via `.sf-table-object.is-selected::before`. The box-shadow lines do not change the status fill. The inherited `:focus-visible` in `@experience/table-book.css` adds a separate 2px `#a7ccff` outline at a 2px offset. Timeline slots use an inset 3px offset to keep focus within the grid. A refused fit uses a written reason in `.sf-assignment-message[role="alert"]` and leaves the **Done** action disabled.

In forced colors, `.sf-table-object.is-candidate::before` uses a double `ButtonText` border. Stools use a dashed border. These indicators do not depend on shadows or keyboard focus. The assignment strip still names the table and the table button exposes `aria-pressed`. **WAIT** and **SEATED** identify the recorded states in text.

## Typography

The shell uses system sans serif at 14px with 1.35 line height and tabular numerals. The guest name has 650 weight. Time and visit notes are subordinate at `0.81em` and `0.79em`. Table numbers use `0.93rem` at 1.08 line height. The `0.64rem` table label names the occupancy state. The floor details repeat the table number and status at normal scale. Reservation and guest editor headings use 18px at 650 weight. See `.sf-visit-name`, `.sf-visit-time`, `.sf-table-top`, and `.rg h2` in `@experience/service-floor.css` and `@experience/reservation-guest.css`.

## Layout

At 740px or wider, place the guest rail next to the floor or timeline. Its width is `clamp(246px, 28vw, 344px)`. Put guest search and compact sort and filter controls above the queues. Place the assignment strip above the work area, with the party and count beside its table candidate, fit message, **Cancel**, and **Done**. Below the floor, keep the cover strip separate from the table symbols. In the Noor Patel fixture, table 114 remains available while it has the blue candidate outline. Plotting changes both the table and the guest row to **WAIT**.

Below 740px, switch between **Guests** and **Floor Plan** instead of squeezing the rail against the map. Preserve the chosen party and table as the pane changes. Scroll the map within its own viewport. The floor has a 500px minimum width and 415px minimum height. On coarse pointers those minima are 680px and 600px. The 390 × 844 plotted view keeps **114 WAIT**, the named party, and the status command visible without page-level horizontal scroll. At 650px or less, stack the reservation picker and editor. See `.compact-navigation`, `.service-workspace`, `.sf-floor-viewport`, `.sf-floor-map`, and `.rg-editor-body` in `@experience/table-book.css`, `@experience/service-floor.css`, and `@experience/reservation-guest.css`.

## Elevation & Depth

The guest search and filter controls are flat. `.sf-search` places the field on a dark inset with a 4px radius. `.sf-rail-sort select` uses a 28px lower bound and no shadow. Use borders and background changes to mark the queues and service chrome. On the floor, a `0 2px 4px #060b1285` shadow defines each table silhouette. The reservation editor has a side shadow. Its light `.rg-confirm` has a `0 16px 64px #0009` shadow and a dark mask. Use that change in material for reservation confirmation, not for trial placement. See `@experience/service-floor.css` and `@experience/reservation-guest.css`.

## Shapes

Keep table geometry recognizable. `.sf-table-object` distinguishes the square, long, round, and diamond tables, with small circles for stools. `.sf-shape-round::before` uses a 50% radius on a 60px square. The button can be larger than the silhouette. A 24px stool defaults to a 28px hit region and expands to 40px on a coarse pointer. Other table hit regions have a 38px lower bound and expand to 44px on a coarse pointer. The outline for a selected table follows its silhouette rather than filling the hit region. Do not turn the floor into a stack of guest cards.

## Motion & Micro-interaction

Selection, warnings, waiting, seating, and completion change in place. The stylesheets declare no CSS animation, transitions, or smooth scroll for these changes. They do not need a separate reduced-motion variant. The focus reveal scheduled by `@experience/table-book.js` on resize is not a transition. The 500ms Timeline press-and-hold in `wire` in `@experience/service-floor.js` is an input threshold, not a visual effect. Do not delay the occupancy words or replace them with a transient animation.

## Voice & Content Strategy

Name the party, table number, and size where the host checks fit. Explain an invalid fit in terms of available seats or the existing booking. In the assignment strip, **Done** records the plot only for a waitlist visit. The table and row use **WAIT** until the host chooses **Seated** in the status menu. After seating, **Done** in the status menu completes the visit and frees the table. Do not treat the two **Done** buttons as the same command.

## Components

- **Assignment strip and table.** `assignmentStrip` and `chooseTable` in `@experience/service-floor.js` render a candidate without changing occupancy. `selectionProblem` checks the actual table and service slot. Cancel or Escape dismisses the candidate. A valid **Done** calls `saveAssignment`. The party stays in the waitlist, and **WAIT** replaces the candidate-only treatment as the persistent occupancy label. A table click outside assignment inspects it without changing the visit.
- **Seating and completion.** `presentation` draws the table status from the visit rather than the current selection. `changeStatus` calls `transitionVisit` in `@experience/service-state.js`. Committing seating moves the guest to **SEATED** and changes the table. Completing clears the table while History retains assignment, seating, and completion on the same visit. The disabled-by-default **Auto-seat by dragging from the reservation list to a table** setting is a separate direct commit path. **Seat Walk-In** is also an explicit direct commit. Neither is a table-fit preview.
- **Reservation draft.** The Timeline can open the dark `.rg-layer-booking`. A draft keeps the table, time, note, and field focus when the host switches to **Inspect service** and back. The light `.rg-confirm` names the reservation before commit and requires a staff selection. It does not imply anyone is seated. See `@experience/reservation-guest.js` and `@experience/reservation-guest.css`.

## Do's and Don'ts

- Preserve the same table number and room position while its state changes. Repeat a waiting plot's status on the floor and in the guest record.
- Keep search and filters compact so a host can find a party without losing the queue. Do not add discovery tiles, promotional color, or another row of summary cards.
- Do not promote the selected outline, a capacity match, or the reservation review into proof of seating. Keep the status, focus, and candidate cues distinct.
- In forced colors, keep the candidate mark distinct from the keyboard focus outline. Compare the candidate with an available table while focus is elsewhere.
