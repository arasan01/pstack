---
version: alpha
name: Quiet Folio
description: Preliminary visual specification for the editable folio, review pane, and Find utility.
colors:
  chrome: '#f7f7f8'
  chrome-ink: '#222226'
  primary: '#ffffff'
  paper-ink: '#242422'
  find-fill: '#fcfcfdf7'
  match: '#fff1aa'
  active-match: '#ffce44'
  replaced: '#e9efdc'
typography:
  chrome:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: 13px
  manuscript-default:
    fontFamily: Georgia, serif
    fontSize: 17px
    lineHeight: 1.53
  running-head:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: 10px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: .12em
spacing:
  find-padding: 10px
  find-compact-padding: 7px
rounded:
  find: 12px
  find-field: 6px
components:
  workbench-chrome:
    backgroundColor: '{colors.chrome}'
    textColor: '{colors.chrome-ink}'
    typography: '{typography.chrome}'
  manuscript-paper:
    backgroundColor: '{colors.primary}'
    textColor: '{colors.paper-ink}'
    typography: '{typography.manuscript-default}'
  find-utility:
    backgroundColor: '{colors.find-fill}'
    rounded: '{rounded.find}'
  find-field:
    backgroundColor: '{colors.primary}'
    rounded: '{rounded.find-field}'
    height: 29px
  search-match:
    backgroundColor: '{colors.match}'
    textColor: '{colors.paper-ink}'
  active-search-match:
    backgroundColor: '{colors.active-match}'
    textColor: '{colors.paper-ink}'
  replaced-word:
    backgroundColor: '{colors.replaced}'
    textColor: '{colors.paper-ink}'
---

# Margin Notes

## Overview

**Preliminary.** Quiet Folio describes the [Margin Notes workbench](experience/index.html). Independent review of the complete experience is on hold.

The editor reads and edits the same white page. The adjacent Comments & Changes pane works on a quote or tracked change. The Find utility works on an occurrence of the current query. Print or export creates a separate reading preview from the document. None of those panes replaces the editable page or owns its selection by default.

## Colors

Keep the paper opaque and give chrome a weak `#d5d5d8` rule. On `.paper`, ordinary matches use pale yellow. The active match uses stronger yellow plus a 2px `#a86a17` lower edge. The replaced word uses pale green with a 2px `#77904a` lower edge. Those marks belong to the manuscript, not to a duplicated result excerpt. Focus belongs on the keyboard target, such as the separate 2px `#cd843e` outline on `.find-field:focus-within`. See `@experience/workspace.css`.

## Typography

The workbench uses a 13px system sans. The `.paper` default uses 17px Georgia, before document styles and zoom. The running head uses tracked 10px sans at weight 600. The Find title uses 600 weight, and the count and replacement actions use 11px at wide widths. Keep the query, count, and manuscript on separate reading scales.

## Layout

At wide widths, the page navigator sits left of `.writing`, and the Format or Document inspector sits right. The review toolbar and manuscript share the central reading area. **Document Only** hides the navigator without creating a different document or a read-only mode. The left review pane is distinct from both the paper and the inspector. At 740px and below, Comments and the inspector use the full-width row below the writing area. The paper keeps its stock dimensions. `.writing > .canvas .pages > article.paper` sets the compact screen scale floor to `.78`. See `@experience/index.html#workbench`, `@experience/layout.css`, and `@experience/workspace.css`.

At wide widths, Find floats at the bottom right of the writing area, up to 435px wide. At 740px and below, `.find` in `@experience/layout.css` places it in a static grid row above the canvas with a 3px margin. Replacement commands gain a 34px minimum height. At 350px and below, the expanded commands span the utility and the arrow pair takes a separate row. Judge the layout at the active occurrence rather than on a clean first page.

## Elevation & Depth

`.paper` casts `0 1px 5px #20202829`. The nonmodal `.find` has a nearly opaque `#fcfcfdf7` fill and, when floating, `0 8px 24px #0003, 0 1px 4px #0002` shadow. The compact inline Find row has no shadow. Keep the paper and its text marks opaque in both layouts.

## Shapes

The paper edge is square. Find uses a 12px frame with 6px field corners. The round close control is local to the floating utility. Replace sits in the command row rather than in the margin.

## Motion & Micro-interaction

The Find and review styles do not define an authored transition. `@experience/workspace.js` schedules scroll bookkeeping with animation frames; that is not a motion token. Read the active match from its edge and text location without waiting for an animation. Keyboard and reduced-motion behavior have not been independently accepted for this candidate.

## Components

**Reading area and review.** `@experience/index.html#canvas` contains the manuscript pages. `@experience/index.html#comments` contains the review list and the selected thread. Keep the margin marker tied to its quote. Comment replies and tracked-change acceptance are different actions.

**Find & Replace.** Open `@experience/index.html#find` from **View**. The gear precedes the query and count. In expanded mode, the replacement field sits below the query and the arrows sit beside the commit commands. Advance to the second **Rain** and replace only that match. Undo restores the exact second occurrence as the active match. Retests covered body text, text boxes, tables, and headers.

**Output preview.** `@experience/output.css` separates the scaled committed paper from the output controls. It is not the editing canvas and does not consume a replacement or reply draft. The native reference did not show the current light appearance with Replace expanded or the recovery state.

**Compact Find.** Keep the actual selected sentence visible in the paper and provide a 14px reading aid. Independent replay verified this at 320 × 700 with Track Changes on and at 390 × 844 with Track Changes off. Closing Find restores the page, normal zoom, prior pan, and inspector focus. Explicit navigation takes precedence. These retests do not change the preliminary status.

**Retest criteria.** At 320px and 390px, verify the active word in its sentence with the Find controls still reachable. Replace the second match, then Undo. The second match should again be active with the replacement draft intact. Check that subsequent match navigation starts from that occurrence. Apply Italic and Bold to the same range and check the rendered font independently of the inspector label.

## Do's and Don'ts

- Keep the active word, the field with keyboard focus, and the active document separately identifiable.
- Keep the prose on paper rather than dividing it into floating panels.
- Do not present a documented command, a local fixture result, or a lint pass as admission or native parity.
