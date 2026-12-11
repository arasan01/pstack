---
version: alpha
name: Stockline
description: A retail planogram workspace for arranging packages, checking fit, and issuing saved revisions.
colors:
  primary: '#202428'
  canvas: '#f4f5f6'
  surface: '#ffffff'
  navigation: '#191a1d'
  navigation-accent: '#ff6d00'
  editor-ink: '#1d2023'
  editor-muted: '#505861'
  editor-rule: '#d3d5d8'
  editor-action: '#e96b10'
  selection: '#1768ad'
  focus: '#1768c4'
  footprint-focus: '#111111'
  invalid-fit: '#9b281d'
  top-frame: '#b97235'
typography:
  app:
    fontFamily: 'system-ui, sans-serif'
    fontSize: 0.875rem
    lineHeight: 1.45
  editor:
    fontFamily: 'Arial, sans-serif'
    fontSize: 12px
    lineHeight: 1.35
rounded:
  field: 3px
  button: 4px
  dialog: 6px
spacing:
  action-inline: 8px
  placement-gap: 5px
  stage-inline: 10px
components:
  placement-field:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.editor-ink}'
    rounded: '{rounded.field}'
  invalid-fit:
    textColor: '{colors.invalid-fit}'
---

## Overview

In [Shelf Plan](experience/index.html), a retail merchandiser adjusts a planogram and checks whether a proposed placement fits before committing it. The workspace connects the store plan, product catalog, editor, and local publication.

Use white and pale gray for the editor and compact corners around controls. Reserve orange for active navigation and Save, and keep blue on selection and keyboard focus.

**Workflow reference.** [PlanoHero's manual layout guide](https://helpdesk.planohero.com/en/article/manual-product-layout-2q79ez/#3-how-to-place-a-product-on-a-shelf) shows the product list, numbered shelf, and Top view. The exact measurements on rejected placements and the edit-only Undo describe this study, not the commercial editor.

## Store plans

Open on the store floor drawings. Number the fixtures on each plan and match those numbers to the saved shelf elevations below. Open the whole floor or select one fixture in context.

`stores.js` uses the same coordinates for the overview and floor editor. Keep List, filters, and separate saved revisions. Stack the plans at 390 px. Give each map and fixture its own keyboard and pointer target.

## Colors

Dark uses charcoal for the catalog, store list and editing controls. Teal marks the chosen plan. Keep floor drawings, product packs, shelf lighting and printed instructions independent of Pearl's appearance.

In Light, keep navigation dark and most of the editor white. Use blue for the selected footprint and its row in the product table. Use `#9b281d` for the rejected outline and for the message that gives the measurement. Leave the committed package's color unchanged. Invalid-fit text on white has 7.73:1 contrast. Use a dashed black ring for keyboard focus and a solid blue outline for selection.

## Typography

Use the compact editor size for package identity, facings, and distances. Keep `mm` next to the offset labels and use tabular numerals in fields and clearance readouts. Keep the package code visible on the footprint so color alone does not identify a product.

## Layout

Keep the catalog beside the shelf on wide screens. At widths of 680 px or less, open the catalog on demand. Keep the view switch, the selected footprint, and the offset editor in the same flow. At 390 px, the From back field measured 78.25 × 36 CSS px. Keep the fixture boundary and its BACK and FRONT labels above the editor.

## Elevation & Depth

Shade the original package shapes so they are distinguishable. Keep the shelf field plain and mark the back with a solid rail. In Top view, emphasize the package's outside edges and their distance to the rail over its illustrated face. Keep the catalog flat and reserve shadow for the compact catalog overlay and dialogs.

## Shapes

Round the top corners of the measured board by 4 px. Keep product footprints square within it. Draw the committed edge as a solid 2 px stroke in `#1768ad`. Dash the proposed edge. Use the true footprint, including facings and depth rows, as the visible extent of a placement.

## Motion & Micro-interaction

Redraw the geometry with the current input. Do not animate the package into an invalid position. Keep orbit and projection changes out of placement history.

During a placement gesture, keep the projection and the scale that maps pointer movement to shelf distance fixed, even if the initial selection reveals the inspector.

## Components

**Shelf placement.** Keep the same package selected across Orbit, Front, and Top. In Sparkling water, the Cola Zero footprint on Shelf 5 starts 22 mm from the left and 165 mm from the back. A draft 16 mm past the back edge shows the overhang and disables **Apply**. The committed package stays where it is. After a move that fits, **Undo** restores the original placement without changing the view.

**Pick from shelf.** Use the actual projected face as the package's direct pointer target. When a face is too small or occluded, offer a separate row for each placement on the selected shelf. Show the SKU and its X and depth coordinates before selection. Rows are 44 CSS px high at both 390 and 1200 px. Picking a row and picking its projected face select the same placement. Neither action moves the package or adds an undo entry.

**Revisions.** Keep the working edit, the saved revision, and the published snapshot distinct. **Layout** shows the published revision. **Control** compares evidence with that same revision's position mask. An edit or Undo in the editor does not change a published snapshot.

## Do's and Don'ts

- Keep the committed object in view when a proposal fails.
- Name the interfering edge or product and give the measured extent.
- Do not use product colors to indicate a successful fit.
- Do not imply native CAD import or publication to a live store system.
