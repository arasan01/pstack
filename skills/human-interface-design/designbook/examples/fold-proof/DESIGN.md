---
version: alpha
name: Fold Proof
description: Inspect imposed plates, a hinged folding sheet, and finished reader spreads on one proof bench.
colors:
  primary: "#0264BF"
  workspace: "#FFFFFF"
  surface: "#FAFAFA"
  tray: "#F1F2F4"
  stock: "#FFFEFA"
  reverse-stock: "#E5EAF0"
  ridge-light: "#FFF5DA8C"
  ridge-crest: "#FFFBEDE6"
  ridge-shadow: "#1B211E54"
  crease-shadow: "#23344D55"
  crease-core: "#192A4473"
  crease-light: "#F5FBFF9C"
  stock-edge: "#AFB7C1"
  contact: "#7C8897"
  ink: "#222222"
  muted: "#49586A"
  tool-rule: "#C0C7D1"
  divider: "#DCE0E5"
  tool-hover: "#EEF0F4"
  trim: "#34362F"
  fold: "#A9400E"
  selection: "#00529E"
  selection-surface: "#E9F2FB"
typography:
  body:
    fontFamily: system-ui
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.4
  title:
    fontFamily: system-ui
    fontSize: 1.4rem
    fontWeight: 680
    lineHeight: 1.2
  tool:
    fontFamily: system-ui
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.4
  folio:
    fontFamily: ui-monospace
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.4
spacing:
  desktop-target: 36px
  touch-target: 44px
  bench-gutter: 24px
  narrow-bench-gutter: 18px
  narrow-enlarged-gutter: 7px
  inspection-min-width: 248px
  inspection-max-width: 352px
  leaf-tick-width: 20px
  leaf-tick-height: 3px
  fold-viewport-min: 148px
  fold-viewport-max: 590px
  stock-edge: 2px
  contact-edge: 1px
rounded:
  tool: 4px
  tool-inner: 3px
components:
  job-title:
    textColor: "{colors.ink}"
    typography: "{typography.title}"
  proof-bench:
    backgroundColor: "{colors.tray}"
  fold-viewport:
    backgroundColor: "{colors.tray}"
    height: "{spacing.fold-viewport-min}"
  stock:
    backgroundColor: "{colors.stock}"
  reverse-stock:
    backgroundColor: "{colors.reverse-stock}"
  ridge-left-shoulder:
    backgroundColor: "{colors.ridge-light}"
  ridge-crown:
    backgroundColor: "{colors.ridge-crest}"
  ridge-right-shoulder:
    backgroundColor: "{colors.ridge-shadow}"
  crease-left-shoulder:
    backgroundColor: "{colors.crease-shadow}"
  crease-recess:
    backgroundColor: "{colors.crease-core}"
  crease-right-shoulder:
    backgroundColor: "{colors.crease-light}"
  stock-edge:
    backgroundColor: "{colors.stock-edge}"
    height: "{spacing.stock-edge}"
  paper-contact:
    backgroundColor: "{colors.contact}"
    height: "{spacing.contact-edge}"
  trim-mark:
    backgroundColor: "{colors.trim}"
  fold-mark:
    backgroundColor: "{colors.fold}"
  folio:
    textColor: "{colors.muted}"
    typography: "{typography.folio}"
  facing-page:
    backgroundColor: "{colors.selection}"
    textColor: "{colors.workspace}"
    typography: "{typography.folio}"
  reverse-page:
    backgroundColor: "{colors.selection-surface}"
    textColor: "{colors.selection}"
    typography: "{typography.folio}"
  leaf-tick:
    backgroundColor: "{colors.selection}"
    width: "{spacing.leaf-tick-width}"
    height: "{spacing.leaf-tick-height}"
  tool:
    backgroundColor: "{colors.workspace}"
    textColor: "{colors.ink}"
    height: "{spacing.desktop-target}"
    rounded: "{rounded.tool}"
    typography: "{typography.tool}"
  tool-border:
    backgroundColor: "{colors.tool-rule}"
  bench-divider:
    backgroundColor: "{colors.divider}"
  tool-hover:
    backgroundColor: "{colors.tool-hover}"
  detail-action:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.workspace}"
    rounded: "{rounded.tool}"
    typography: "{typography.tool}"
---

# Fold Proof

## Overview

The [proof bench](../index.html#app=fold-proof) has three views of the same eight-page booklet. **Flat sheet** checks imposition and reverse ink. **Fold** shows how one press sheet closes. **Reader** shows the finished page order. The proof does not measure ink opacity, paper creep, or press tolerances.

## Colors

Set the stock against a light gray tray. Keep the front margin warm and the reverse margin cool. Use dark trim marks, a dashed fold axis, and a solid blue leaf tick. Use a solid fill for the selected folio and an outline for its reverse. Do not use hue alone to distinguish selection from the hinge.

## Typography

Use system type for the job title and tool labels. Use monospace numerals for page positions and show-through values. Keep the publication's serif type in the proof. Its size scales with the stock.

## Layout

Give one view the bench at a time. Put the view buttons above the bench. Keep **Orbit** above the folding sheet and **Fold angle** below it. Reserve 226 px of frame height for surrounding controls and captions. Keep the folding viewport between 148 and 590 px high so its controls fit in a 320 × 360 studio frame.

In **Flat sheet**, put **Show through** above the artwork. At 680 CSS pixels and wider, place inspection beside the normal bench. The pane takes 34% of the viewport width with a minimum of 248 px and a maximum of 352 px. In the studio, reserve 308 px for controls, margins, and folios. Fit the paper at 320:225 in the remaining height. Do not reduce the paper width limit below 440 px.

Below 680 px, place the inspection pane below the bench. **Enlarge face** also places the pane below the bench and removes the height limit. At 680 px and narrower, the enlarged view reduces the side gutters from 18 to 7 px. Keep reader pages on one baseline with local horizontal scrolling. The studio window shows the document name without a second app title or gallery link.

## Elevation & Depth

Draw a 2 px cut edge and a 1 px contact line below the stock. The contact line follows the paper. Keep the trim ticks detached from the edge so the paper thickness cannot be mistaken for a crop mark.

In **Flat sheet**, shade the shoulders of the ridge on the front and the recess on the back. Keep the ridge distinct from the press marks. Omit its shading in increased contrast. In forced colors, use a system-color boundary and omit the contact shadow.

In **Fold**, project both halves around a shared spine. The camera angle determines the visible sides and which paper overlaps the other. At full closure the reverse faces are inside the fold. Keep the ink, folios, and leaf tick attached to the moving paper.

At 0%, display only facing artwork. At higher settings, mirror the opposite artwork horizontally, lighten it, and multiply it inside the trim box. Leave press marks, folios, and the stock margins outside the blend.

## Shapes

Keep the bench and stock square. Give the sheet picker and flip button a shared outline with 4 px outer corners and a divider. Leave room around the group for a visible keyboard outline. The proof's page buttons cover both full page areas. Use a short blue tick in the stock margin and a blue folio to mark the tracked half. Do not trace the trim edge.

## Motion & Micro-interaction

In **Flat sheet**, a short-edge turn rotates the whole paper. The trim ticks and center fold marks stay fixed. **Inspect turn** previews a turn angle. Release or press Enter to settle on the nearer face. At 90°, settle on the original face. Escape cancels the preview. With reduced motion, a flip shows the destination without a transition.

In **Fold**, **Fold angle** moves both halves without easing. An orbit changes only the camera. Release or press Enter to keep the pose. Tab keeps a keyboard preview. Escape cancels the current edit. Pointer cancellation or loss of the studio window restores only the unfinished edit. **Reset orbit** restores the view without moving the fold.

## Voice & Content Strategy

Name the current face in **Flat sheet**. Use **Open**, **Part folded**, and **Closed** for hinge states. In **Reader**, identify the reverse page separately from the facing page. At 0%, label the ink comparison **Opaque stock**.

## Components

**Flat sheet.** Pair the front and back for each press sheet. Connect the two sides of a tracked leaf with a solid line. Keep trim and folio overlays independent of selection. **Reset** clears show-through. **All faces** restores the smaller proof and clears show-through without changing the selected page.

**Fold.** The fold angle and the camera are independent. Choose a visible part of the paper to track its leaf. Keep the dashed spine separate from the solid tracking tick. The cross-section by the angle rail shows the opening at the spine.

**Reader.** Group pages as 1, 2 and 3, 4 and 5, 6 and 7, and 8. Selecting a reader page also locates its press sheet, face, and physical leaf. Page 2 faces page 3 in the finished booklet. Its reverse is page 1.

Keep primary controls 36 px tall with a fine pointer at wide widths and 44 px tall at narrow widths or with a coarse pointer.

## Do's and Don'ts

Use the contact shadow for paper only. Keep selection on the page and focus on the control. Do not change the trim geometry or selected leaf when the operator adjusts show-through.
