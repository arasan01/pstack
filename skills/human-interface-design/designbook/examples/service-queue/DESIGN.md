---
version: alpha
name: Dispatch Desk
description: A dispatch inbox that separates triage, customer reply, and internal comment.
colors:
  primary: '#5e47ec'
  on-primary: '#ffffff'
  canvas: '#f8f8fa'
  rail: '#f2f0f5'
  sidebar: '#f0eff4'
  paper: '#ffffff'
  ink: '#201d2a'
  muted: '#63606d'
  selected: '#ebe9ff'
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

The tokens above describe Pearl’s light appearance. In dark mode, use charcoal navigation and a slightly lighter thread canvas. Customer mail sits on raised sheets, while internal comments stay close to the canvas. Keep the violet selection marker distinct from keyboard focus and yellow search matches in both appearances.

## Attachments and reply scope

Show the supplied CSV as aligned rows with visible missing cells, not just a filename. Separate the sender and company from the subject, and distinguish the internal audience by a lock as well as text.

In `experience/index.html` retain the inbox, scoped search, independent assignment and disposition, and separate comment and reply drafts. At 320 px use Back between panes. Opening the attachment by pointer or keyboard must not change the case.

## Overview

Dispatch Desk describes the [Service Queue example](experience/index.html) in Interface Studio. Its assignments, comments, and replies change only local fixtures and do not send messages.

A dispatcher can open a case to see who needs which file before taking ownership. The list selects a conversation. Keep independent controls for owner and disposition in the header. In the local thread, **Reply** addresses the customer and **Add internal comment** addresses teammates.

## Colors

`@experience/shell.css` distinguishes the pale gray-violet navigation and thread canvas from white customer mail. The pane divider uses `#e3e0e7`. In the [worklist styles](../../../library/records/worklists.css), `.hid-worklist-list-row.hid-worklist-selected` uses a violet fill with no visible border. Its `::before` adds a 3px dark-violet marker at the start of the row. The marker identifies the selected case even after keyboard focus moves. The row button marks that case with `aria-current`. Yellow marks query matches without selecting the result.

A tinted `.sq-c-bubble` distinguishes an internal comment from customer mail. The author line also identifies it as internal. The idle comment composer uses the same tint. When expanded, it becomes white with an outline.

Keep disposition values legible as words. The header's `.sq-c-dot` uses a dashed circle for **Open** and filled indicators for **Waiting** and **Resolved**. The full words sit beside the indicators. Shell focus uses a 2px `#5140cc` outline. `.sq-c-btn:focus-visible` uses a 2px `#5e47ec` outline in the conversation. A selected row fill, a text highlight, and keyboard focus can appear together.

## Typography

The interface uses the platform sans stack at 14px. Result rows use 13px, previews 12px, and sender names a stronger weight. The header keeps its 15px bold subject above or beside owner and disposition. `.sq-c-message-body` has 1.55 line height for reading. Message timestamps are muted 11px. Short headings leave room for the customer and evidence, including the sender, inbox, and ticket identifier.

## Layout

The wide view keeps the conversation list and selected thread side by side. `#sq-shell` uses a 46px product rail and an inbox sidebar. `#sq-workspace` places the scoped search above both panes. Search hides the inbox sidebar to make room for results. The context panel expands in the right tools column. At container widths up to 1100px, the open panel overlays the thread instead.

At 860px and below, show product navigation, results, the conversation, and the context panel one at a time in the same workspace. `#sq-compact` keeps Back at the top. If the conversation itself is 420px or narrower, `.sq-c-headline` wraps so the subject can span a full line above the actions. Sender and recipients get separate full-width lines. Do not fit search results beside a squeezed thread at this width. Check that Back restores the result context and that the comment and reply targets remain distinct.

## Elevation & Depth

Lines separate the application panes. `.sq-c-message` has a `0 1px 3px #17142a08` shadow and a border. Owner and option popups have a stronger `0 3px 12px #20203221` shadow. The floating layer belongs to the chosen control. Stacking more cards around dispatch rows would remove space for case-to-case comparison.

## Shapes

Use 6px corners on conversation controls, 7px on the selected result, and 9px on the message and reply editor. Use the round disposition markers beside the words, not as substitutes for them.

## Motion & Micro-interaction

The shell, navigation, conversation, and context CSS defines no transition or animation for the core dispatch path. Compact panes change by grid placement and visibility. The owner label, row context, history, and notice show the results of dispatch actions. These styles have no separate reduced-motion treatment. Do not animate an assignment like an incoming message.

## Voice & Content Strategy

Use **Assign** until the case has an owner, then show the owner's name. Keep **Open**, **Waiting**, and **Resolved** in the separate disposition control. Put **Reply** on the customer message. Put **Add internal comment** with the team-visibility hint under the thread. Do not describe taking ownership as a reply or imply that opening a result changes the owner.

## Components

- **Dispatch list.** The `.hid-worklist-action-stack` button groups the sender, subject, and disposition. The `.hid-worklist-selected` row marks the open case, and `.sqn-row-status` shows its status. Distinguish Orbit Foods and Acme Supply by customer and requested file even when the subject matches.
- **Owner and disposition.** `.sq-c-head-actions` in `@experience/conversation.js` renders adjacent controls, not a shared status chip. Reopen the owner picker to restore the previous owner. Inspect the disposition and the sibling case after changing the owner.
- **Customer message and team comment.** `.sq-c-message`, `.sq-c-editor`, `.sq-c-bubble`, and `.sq-c-note-box` in `@experience/conversation.css` separate their reading and writing targets. The outlined comment editor can share white with reply when open, so its label, placement, and visibility hint are essential.

## Do's and Don'ts

- Keep sender, owner, and disposition readable at a glance in both the selected and unselected rows. Do not use the subject to distinguish the two fixtures.
- At a narrow width, change an owner and return to search. The dispatch action should not send a message, change disposition, or affect another case.
- Check the comment label and audience hint even when the comment composer changes color. Do not make color the only audience cue.
