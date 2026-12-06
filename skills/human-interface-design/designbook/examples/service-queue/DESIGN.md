---
version: alpha
name: Dispatch Desk
description: A light dispatch inbox that separates triage, customer reply, and internal comment.
colors:
  primary: '#5e47ec'
  on-primary: '#ffffff'
  canvas: '#f8f8fa'
  rail: '#f2f0f5'
  sidebar: '#edebf1'
  paper: '#ffffff'
  ink: '#201d2a'
  muted: '#63606d'
  selected: '#f2f1ff'
  selected-marker: '#4e3a99'
  comment: 'color-mix(in srgb, #201d2a 6%, #f8f8fa)'
  result-match: '#fff197'
  message-match: '#fff08e'
  waiting-icon: '#a87107'
  resolved-icon: '#28844e'
typography:
  ui:
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    fontSize: 14px
    lineHeight: 1.45
  result:
    fontSize: 13px
  preview:
    fontSize: 12px
  subject:
    fontSize: 15px
    fontWeight: 700
    lineHeight: 1.35
  message:
    fontSize: 14px
    lineHeight: 1.55
  timestamp:
    fontSize: 11px
rounded:
  control: 6px
  selected-row: 7px
  message: 9px
  comment: 7px
spacing:
  product-rail: 46px
  result-top: 8px
  result-start: 17px
  timeline-gap: 14px
components:
  workspace:
    backgroundColor: '{colors.canvas}'
    textColor: '{colors.ink}'
  product-rail:
    backgroundColor: '{colors.rail}'
  inbox-sidebar:
    backgroundColor: '{colors.sidebar}'
  preview:
    textColor: '{colors.muted}'
    typography: '{typography.preview}'
  result-match:
    backgroundColor: '{colors.result-match}'
  message-match:
    backgroundColor: '{colors.message-match}'
    textColor: '#272018'
  waiting-marker:
    backgroundColor: '{colors.waiting-icon}'
  resolved-marker:
    backgroundColor: '{colors.resolved-icon}'
  result-selected:
    backgroundColor: '{colors.selected}'
    textColor: '{colors.ink}'
    rounded: '{rounded.selected-row}'
  selected-row-marker:
    backgroundColor: '{colors.selected-marker}'
    rounded: 2px
    width: 3px
  customer-message:
    backgroundColor: '{colors.paper}'
    textColor: '{colors.ink}'
    rounded: '{rounded.message}'
    typography: '{typography.message}'
  internal-comment:
    backgroundColor: '{colors.comment}'
    textColor: '{colors.ink}'
    rounded: '{rounded.comment}'
  reply-action:
    backgroundColor: '{colors.primary}'
    textColor: '{colors.on-primary}'
    rounded: '{rounded.control}'
---

# Service Queue: Dispatch Desk

## Overview

Dispatch Desk describes the [Service Queue example](experience/index.html) in Interface Studio. Its assignments, comments, and replies change only local fixtures and do not send messages.

A dispatcher can open a case to find out who needs which file before assuming ownership. The list selects a conversation. The owner and disposition controls act on that conversation independently. **Reply** writes to a customer; **Add internal comment** writes to teammates. Keep the dispatch decision in the header and the two writing actions with their audiences.

## Colors

`@experience/shell.css` distinguishes the pale gray-violet navigation and thread canvas from white customer mail. The pane divider uses `#e3e0e7`. In `@experience/navigation.css`, `.sqn-conversation.sqn-selected` uses a `#b7acef` border and a violet fill. Its `::before` adds a 3px dark-violet marker at the start of the row. The marker identifies the selected case even after keyboard focus moves. The row button marks that case with `aria-current`. Yellow marks query matches without selecting the result.

A tinted `.sq-c-bubble` distinguishes an internal comment from customer mail. The author line also identifies it as internal. The idle comment composer uses the same tint. When expanded, it becomes white with an outline.

Keep disposition values legible as words. The header's `.sq-c-dot` uses a dashed circle for **Open** and filled indicators for **Waiting** and **Resolved**. The full words sit beside the indicators. Shell focus uses a 2px `#5140cc` outline. `.sq-c-btn:focus-visible` uses a 2px `#5e47ec` outline in the conversation. A selected row fill, a text highlight, and keyboard focus can appear together.

## Typography

The interface uses the platform sans stack at 14px. Result rows use 13px, previews 12px, and sender names a stronger weight. The header keeps its 15px bold subject above or beside owner and disposition. `.sq-c-message-body` has 1.55 line height for reading. Message timestamps are muted 11px. Short headings leave room for the customer and evidence, including the sender, inbox, and ticket identifier.

## Layout

The wide view keeps the conversation list and selected thread side by side. `#sq-shell` uses a 46px product rail and an inbox sidebar; `#sq-workspace` places the scoped search above both panes. Search hides the inbox sidebar and lets the result column grow. The right tools column expands for context; at container widths up to 1100px the open context panel overlays the thread instead.

At 860px and below, the product navigation, results, conversation, and context panel each take a turn in the same workspace. `#sq-compact` keeps the way back at the top. If the conversation itself is 420px or narrower, `.sq-c-headline` wraps so its subject can span a full line above the actions. Sender and recipients get their own full-width lines. Do not keep both search results and a squeezed thread at this width. Recheck that Back restores the result context and that the comment and reply targets are still distinct.

## Elevation & Depth

Lines separate the application panes. `.sq-c-message` has a `0 1px 3px #17142a08` shadow and a border. Owner and option popups have a stronger `0 3px 12px #20203221` shadow. The floating layer belongs to the chosen control. Stacking more cards around dispatch rows would remove space for case-to-case comparison.

## Shapes

Use 6px corners on conversation controls, 7px on the selected result, and 9px on the message and reply editor. Use the round disposition markers beside the words, not as substitutes for them.

## Motion & Micro-interaction

The shell, navigation, conversation, and context CSS declares no transition or animation for the core dispatch path. Compact panes change by grid placement and visibility. The owner label, row context, history, and notice report outcomes. There is no separate reduced-motion treatment in these styles. Do not animate assignment so that it resembles a new message arriving.

## Voice & Content Strategy

Use **Assign** until the case has an owner, then show the owner's name. Keep **Open**, **Waiting**, and **Resolved** in the separate disposition control. Write **Reply** on the customer message and **Add internal comment** with the team-visibility hint under the thread. Do not call a claim a reply, or imply that merely reading a result took ownership.

## Components

- **Dispatch list.** `.sqn-row-button`, `.sqn-row-status`, and `.sqn-selected` in `@experience/navigation.css` make sender, subject, disposition, and selection comparable. Distinguish Orbit Foods and Acme Supply by customer and requested file even when the subject matches.
- **Owner and disposition.** `.sq-c-head-actions` in `@experience/conversation.js` renders adjacent controls, not a shared status chip. Reopen the owner picker to restore the previous owner. Inspect the disposition and the sibling case after changing the owner.
- **Customer message and team comment.** `.sq-c-message`, `.sq-c-editor`, `.sq-c-bubble`, and `.sq-c-note-box` in `@experience/conversation.css` separate their reading and writing targets. The outlined comment editor can share white with reply when open, so its label, placement, and visibility hint are essential.

## Do's and Don'ts

- Keep sender, owner, and disposition readable at a glance in both the selected and unselected rows. Do not use the subject to distinguish the two fixtures.
- At a narrow width, change an owner and return to search. The dispatch action should not send a message, change disposition, or affect another case.
- Check the comment label and audience hint even when the comment composer changes color. Do not make color the only audience cue.
