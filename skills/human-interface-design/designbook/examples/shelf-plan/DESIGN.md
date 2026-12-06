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

[Shelf Plan](experience/index.html) helps a retail merchandiser adjust a planogram and check whether the proposed placement fits before committing it. The workspace connects the store plan, product catalog, editor, and local publication.

Use white and pale gray for the editor and compact corners around controls. Reserve orange for active navigation and Save, and keep blue on selection and keyboard focus.

**Workflow reference.** [PlanoHero's manual layout guide](https://helpdesk.planohero.com/en/article/manual-product-layout-2q79ez/#3-how-to-place-a-product-on-a-shelf) shows the product list, numbered shelf, and Top view. Exact rejection measurements and edit-only Undo are behavior in the local study, not claims about the commercial editor.

## Colors

Keep navigation dark and most of the editor white. Use blue at the selected footprint and its row in the product table. Draw the rejected outline and its measured message in `#9b281d`, without recoloring the committed package. Invalid-fit text on white is 7.73:1. Use the dashed black footprint focus ring to distinguish keyboard focus from the solid blue selection.

## Typography

Use the compact editor size for package identity, facings, and distances. Keep `mm` next to the offset labels and use tabular numerals in fields and clearance readouts. Keep the package code visible on the footprint so color alone does not identify a product.

## Layout

Keep the catalog beside the shelf on wide screens. At widths of 680 px or less, open the catalog on demand, and keep the view switch, the selected footprint, and the offset editor in the same flow. At 390 px, the measured From back field is 78.25 × 36 CSS px. The fixture boundary and its BACK and FRONT labels stay above the editor.

## Elevation & Depth

Shade the original package shapes to make forms distinguishable. Keep the shelf field plain and use a solid back rail to locate depth. In Top view, the package's outside edges and their distance to the rail matter more than its illustrated face. Keep the catalog flat and reserve shadow for the compact catalog overlay and dialogs.

## Shapes

Round the top corners of the measured board by 4 px. Keep product footprints square within it. Draw the committed edge as a solid 2 px stroke in `#1768ad`. Dash the proposed edge. Use the true footprint, including facings and depth rows, as the visible extent of a placement.

## Motion & Micro-interaction

Redraw the geometry with the current input. Do not animate the package into an invalid position. Keep orbit and projection changes out of placement history.

Keep the projection and its pointer-to-shelf scale stable through a placement gesture, including when a selection first reveals the inspector.

## Components

**Shelf placement.** Keep the same package selected across Orbit, Front, and Top. In Sparkling water, the Cola Zero footprint on Shelf 5 starts 22 mm from the left and 165 mm from the back. A draft 16 mm past the back edge marks the overhang and disables **Apply** without moving the package. After a fitting move, **Undo** restores the original placement without changing the view.

**Pick from shelf.** Keep the visible package and its direct hit tied to the actual projected face. When a face is too small or occluded, offer a separate row for each placement on the selected shelf. Show the SKU and its X and depth coordinates before selection. Rows are 44 CSS px high at both 390 and 1200 px. Choosing a row selects the same placement as the direct hit. It does not move the package or add an undo entry.

**Revisions.** Keep the working edit, the saved revision, and the published snapshot distinct. **Layout** shows the published revision. **Control** compares evidence with that same revision's position mask. An edit or Undo in the editor does not change a published snapshot.

## Do's and Don'ts

- Keep the committed object in view when a proposal fails.
- Name the interfering edge or product and give the measured extent.
- Do not use product colors to indicate a successful fit.
- Do not imply native CAD import or publication to a live store system.
