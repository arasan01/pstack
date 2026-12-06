---
version: alpha
name: Service Queue
description: A support inbox with a comparison roster, conversation, and case-specific ownership controls.
colors:
  desk: "#E9EFEC"
  ledger: "#F4F7F5"
  paper: "#FDFEFC"
  handoff: "#EDF1EF"
  ink: "#202B2C"
  quiet: "#506262"
  rule: "#CFD8D5"
  control-border: "#84958F"
  hover: "#E8EEEA"
  selected: "#E2EDE8"
  primary: "#216253"
  deadline: "#87471D"
  focus: "#1363A4"
  internal-note: "#FAF4E3"
  note-edge: "#AE8752"
typography:
  customer:
    fontFamily: system-ui
    fontSize: 22px
    fontWeight: 680
    lineHeight: 1.15
  subject:
    fontFamily: system-ui
    fontSize: 15px
    fontWeight: 680
    lineHeight: 1.35
  message:
    fontFamily: system-ui
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.5
spacing:
  roster-min-width: 254px
  ownership-width: 192px
  reading-width: 680px
  row-min-height: 64px
  handoff-min-height: 46px
  action-height: 38px
  compact-target: 44px
  time-gutter: 46px
  compact-time-gutter: 37px
rounded:
  control: 4px
  assignment: 5px
components:
  standalone-desk:
    backgroundColor: "{colors.desk}"
    textColor: "{colors.ink}"
  roster:
    backgroundColor: "{colors.ledger}"
  ticket-hover:
    backgroundColor: "{colors.hover}"
  selected-ticket:
    backgroundColor: "{colors.selected}"
    textColor: "{colors.ink}"
  selected-ticket-marker:
    backgroundColor: "{colors.primary}"
    width: 3px
  timestamp:
    textColor: "{colors.quiet}"
  deadline:
    textColor: "{colors.deadline}"
  handoff:
    backgroundColor: "{colors.handoff}"
  conversation:
    backgroundColor: "{colors.paper}"
    typography: "{typography.message}"
  internal-note:
    backgroundColor: "{colors.internal-note}"
  secondary-action-pressed:
    backgroundColor: "{colors.rule}"
  assignment-editor:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.assignment}"
  assignment-confirmation:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.paper}"
    rounded: "{rounded.control}"
---

# Service Queue

## Overview

[Service Queue](../index.html#app=service-queue) is for agents who compare and take several cases during a shift. Acme and Orbit both ask about an invoice export. Keep their ticket numbers, different requests, and deadlines visible while the agent reads a conversation. Opening a case, changing its owner, and moving to the next case are separate actions.

## Colors

Use an opaque pale gray-green roster and a lighter conversation area. Mark the open row with a green edge and tint. The blue focus outline belongs to the control that has keyboard focus, even if it is not the open row. Prefix deadlines with `Due`. Use the saturated green button face only when a change is ready to commit. The label and its background change together.

Use `control-border` at input boundaries, `note-edge` at the leading edge of an internal note, and `focus` for keyboard outlines. These are CSS borders and outlines rather than component fills.

## Typography

Lead the case header with its customer and ticket number. The customer is 22 px at regular widths and 19 px in compact mode. Use tabular digits for ticket numbers, timestamps, and deadlines. Set messages at 15 px, or 14 px in compact mode, with a 1.5 line height.

## Layout

Place the inbox on the left and the conversation in the center. Keep the assignee and their affiliation at the open case's right edge. Reserve space for a small editor there without adding a full-height inspector. The roster and conversation scroll independently. Put the last change and its Undo in one handoff strip.

At 849 px wide or below, or 440 px high or below, show either the inbox or the conversation. Put **Back to inbox** in the handoff strip. Move ownership into the case header and open its editor over part of the conversation. Keep at least 44 px for compact controls. At 320 × 360 px, the visible pane scrolls beneath its controls. In an embedded window 299 px wide or narrower, or 340 px high or shorter, let the controls and content scroll together.

The studio supplies the embedded window title and frame. The standalone page retains its title and gallery link. Inbox navigation does not change browser history.

## Elevation & Depth

Separate regions with rules, not a stack of cards. Customer messages sit directly on the reading area. A shaded block, leading rule, and **Internal note** label distinguish team-only content. The compact ownership editor casts a shadow because it overlaps the conversation. The wide editor does not cast a shadow.

## Shapes

Use 4 px control corners, a 5 px editor corner, and flat full-row ticket buttons. Do not frame individual customer messages.

## Motion & Micro-interaction

Move only affected roster rows after an ownership change. An interrupted change starts at the current row positions. With reduced motion, update immediately. Cancel row motion when the window loses foreground or becomes hidden. Switching windows preserves the active ticket, reading position, filters, note text and selection, and Undo target. The studio owns focus when switching windows.

## Components

- **Ticket row.** Show customer and ticket number together, the subject and distinguishing request below, and the deadline at the trailing edge. Filter the roster without changing the open case.
- **Ownership.** Keep the assignee and affiliation distinct. Name the target in the editor. Choosing a recipient does not apply a change. **Cancel** or Escape closes the editor without changing the owner. Confirm an assignment or manual unassignment explicitly.
- **Next.** Open the next matching ticket without changing its owner. An ownership change leaves the current case open, even if that case leaves the roster.
- **Handoff.** Name the changed customer and ticket number. **Undo** restores the previous owner of that ticket. It does not navigate to it or change the open case's filters, draft, or scroll position.
- **Conversation.** Align times in a shared gutter. Preserve each ticket's reading position and draft separately. An agent can prepare an internal note before assignment. Posting the note requires the case to be assigned to that agent.
