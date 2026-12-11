---
version: alpha
name: Quiet Folio
description: Preliminary visual specification for the editable folio, review pane, and Find utility.
colors:
  chrome: '#f7f7f8'
  chrome-ink: '#222226'
  primary: '#ffffff'
  paper-ink: '#242422'
  find-fill: '#fcfcfde0'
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

## Manuscript navigation

Open the editable manuscript directly. File → Open switches manuscripts. Make the rain scene a two-ink street print, give the selected miniature a narrow registration edge and float Find over the opaque page on frosted glass.

Navigate by thumbnail or keyboard, replace the second Rain, then undo. At 320 × 700 keep the reading aid and inline controls together without changing the page geometry.

## Overview

**Preliminary.** Quiet Folio is the theme for the [Margin Notes workbench](experience/index.html). In the Interface Studio Launcher, choose **Document Editor**. Independent review of the complete experience is on hold.

Read and edit the document on the same white page. Use Comments & Changes to review a quote or tracked change. Use Find to select an occurrence of the current query. Print and export show a separate reading preview. The page remains the editing canvas and retains its selection by default.

## Colors

Light uses pearl-gray tools. Dark uses charcoal for the navigator, inspector, review pane and Find. Keep the manuscript, thumbnails, search marks and printed pages on the same white stock in both appearances.

Keep the paper opaque and give the chrome a subtle `#d5d5d8` border. On `.paper`, ordinary matches use pale yellow. The active match uses stronger yellow and a 2px `#a86a17` lower edge. The replaced word uses pale green and a 2px `#77904a` lower edge. Apply these marks to the manuscript itself rather than duplicating its text in an excerpt. Mark keyboard focus separately, as with the 2px `#cd843e` outline on `.find-field:focus-within`. See `@experience/workspace.css`.

## Typography

The workbench uses a 13px system sans. The `.paper` default uses 17px Georgia, before document styles and zoom. The running head uses tracked 10px sans at weight 600. The Find title uses 600 weight, and the count and replacement actions use 11px at wide widths. Keep the query, count, and manuscript on separate reading scales.

## Layout

At wide widths, the page navigator sits left of `.writing`, and the Format or Document inspector sits right. The review toolbar and manuscript share the central reading area. **Document Only** hides the navigator without creating a different document or a read-only mode. The left review pane is distinct from both the paper and the inspector. At 740px and below, Comments and the inspector use the full-width row below the writing area. The paper keeps its stock dimensions. `.writing > .canvas .pages > article.paper` sets the compact screen scale floor to `.78`. See `@experience/index.html#workbench`, `@experience/layout.css`, and `@experience/workspace.css`.

At wide widths, Find floats at the bottom right of the writing area and is up to 435px wide. At 740px and below, `.find` in `@experience/layout.css` moves into the grid row above the canvas with a 3px margin. Replacement commands gain a 34px minimum height. At 350px and below, the expanded commands span the utility, and the arrow pair moves to a separate row. Check the layout with an active match in view, not on a clean first page.

## Elevation & Depth

A short contact shadow defines the paper edge. The nonmodal `.find` blurs content directly underneath it; the compact inline row and reduced-transparency mode use opaque material. Keep the paper and its text marks opaque in both layouts. Compact documents start at **Fit Width**, with thumbnails above the sheet. Selecting a numeric zoom restores the side rail and the `.78` scale floor before magnification.

## Shapes

The paper edge is square. Find uses a 12px frame with 6px field corners. The round close control is local to the floating utility. Replace sits in the command row rather than in the margin.

## Motion & Micro-interaction

The Find and review styles define no transitions. `@experience/workspace.js` uses animation frames to update scroll state, not to animate the active match. The match's edge and position in the text identify it immediately. Keyboard and reduced-motion behavior have not been independently accepted for this candidate.

## Components

**Reading area and review.** `@experience/index.html#canvas` contains the manuscript pages. `@experience/index.html#comments` contains the review list and the selected thread. Keep the margin marker tied to its quote. Comment replies and tracked-change acceptance are different actions.

**Find & Replace.** Open `@experience/index.html#find` from **View**. The gear precedes the query and count. In expanded mode, the replacement field sits below the query, and the arrows sit beside the replacement commands. Advance to the second **Rain** and replace only that match. Undo restores that same occurrence as the active match. Retests covered body text, text boxes, tables, and headers.

**Output preview.** `@experience/output.css` separates the scaled preview of the committed document from the output controls. The preview does not use an uncommitted replacement or reply and is not an editing canvas. The native reference did not show the current light appearance with Replace expanded or the recovery state.

**Compact Find.** Keep the selected sentence visible on the page and provide a 14px reading aid. Independent replay verified this at 320 × 700 with Track Changes on and at 390 × 844 with Track Changes off. Closing Find restores the page, normal zoom, prior pan, and inspector focus unless you navigate elsewhere. The candidate remains preliminary.

**Retest criteria.** At 320px and 390px, verify the active word in its sentence with the Find controls still reachable. Replace the second match, then Undo. The second match should again be active with the replacement draft intact. Check that subsequent match navigation starts from that occurrence. Apply Italic and Bold to the same range and check the rendered font independently of the inspector label.

## Do's and Don'ts

- Keep the active word, the field with keyboard focus, and the active document separately identifiable.
- Keep the prose on paper rather than dividing it into floating panels.
- Do not present a documented command, a local fixture result, or a lint pass as admission or native parity.
