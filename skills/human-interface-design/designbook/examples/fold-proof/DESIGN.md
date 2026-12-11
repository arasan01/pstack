---
version: alpha
name: Press Slate
description: Opaque production controls for imposition, physical folds, and reader spreads.
colors:
  workbench-ink: '#262829'
  primary: '#eeedef'
  field: '#fbfbfc'
  simulation-ink: '#f5f5f6'
  simulation-control: '#666971'
  fold-stage: '#484950'
  reader-stage: '#d3deeb'
  leaf: '#fcfaf2'
typography:
  workbench:
    fontFamily: Segoe UI, Arial, sans-serif
    fontSize: 12px
    lineHeight: 1.35
  simulation-caption:
    fontSize: 12px
    fontWeight: 650
  folio:
    fontSize: 11px
    fontWeight: 650
spacing:
  pane-gap: 4px
  simulation-control-inline: 7px
rounded:
  workbench-field: 0px
  simulation-control: 1px
components:
  workbench-panel:
    backgroundColor: '{colors.primary}'
    textColor: '{colors.workbench-ink}'
    typography: '{typography.workbench}'
  inspector-field:
    backgroundColor: '{colors.field}'
    textColor: '{colors.workbench-ink}'
    rounded: '{rounded.workbench-field}'
  fold-stage:
    backgroundColor: '{colors.fold-stage}'
  reader-stage:
    backgroundColor: '{colors.reader-stage}'
  simulation-paper:
    backgroundColor: '{colors.leaf}'
  simulation-control:
    backgroundColor: '{colors.simulation-control}'
    textColor: '{colors.simulation-ink}'
    rounded: '{rounded.simulation-control}'
---

# Fold Proof

## Folding and reading

Open on the printable folding sheet against a graphite bed. In simulation, angle-dependent light identifies the leaf that moves; a binding shadow identifies the facing edges in the reader.

Keep the press view, job inspector, separate slot selection and camera controls. Check 390 × 844 as well as desktop: open the fold from the sheet, scrub or use arrows, then inspect the reader without changing imposition.

## Overview

Press Slate describes the [admitted print workbench](experience/index.html), not the isolated four-page comparison. A print finisher uses three views of the same job to check where a correction lands on a press face, how the sheet folds, and which pages face each other after binding. Use compact square fields and flat specification panes so the physical sheet is the only object shown in depth.

## Colors

Light pairs near-white fields with gray panels. Dark pairs recessed fields with slate panels. Switch the job tree, inspector and output controls together, keeping the sheet, artwork and stage lighting fixed. The yellow face band names the press side. Cyan identifies the selected slot. In the simulation, the dark fold stage makes the hinge visible. On the pale blue reader stage, keep both paper edges and the gutter visible. Neither stage uses artwork colors to mark selection. See `@experience/workbench.css`, `@experience/production.css`, and `@experience/simulation.css`.

## Typography

Use the system workbench face for controls and dimensions. Use weight 650 for the simulator title at 12px and the reader folios at 11px. Use tabular numerals so the angle and face readouts stay aligned as they change. Reserve artwork typography for the imposed pages rather than the tools.

## Layout

At wide widths, `.wb-workspace` puts the job tree, inspector, and graphics in one row above a shared list. At 760px or when the viewport is no taller than 460px, the sheet comes first, followed by the job tree and inspector, then the list. At 520px, the panes stack. Let the workflow strip scroll instead of shrinking the labels to fit.

Place the angle or reader scrub control below the simulation stage. At 620px or a height no greater than 520px, `.sim-work` moves its tool rail above the stage. At that size, distinguish the fold angle, the visible folio readout, and the page on the reverse. Keep facing pages together in the reader rather than splitting them into separate panels.

## Elevation & Depth

Use opaque panes for print controls. Give the floating simulator a `0 11px 42px #17212c66` shadow against a `#28333e60` backdrop. Give the reader's paper its own `0 3px 7px #263f5c55` shadow. Show the fold with the actual sheet planes. Do not give each pane frame its own shadow.

## Shapes

A square press slot follows the plate coordinates. Mark selection with a double inset edge and keyboard focus with a separate dashed outline. On `.sim-art`, a 2px solid selection edge follows the paper, and a dashed focus edge sits 3px inside it. Simulation controls use 1px corners, a 28px minimum height, and a 2px `#b7e8ff` focus outline on the dark rail. Workbench focus uses `#224b62`. Keep the fold hinge distinct from the reader gutter.

In the independent compact replay at 390 × 844, the dashed focus edge on the page 2 face remained distinct from the selection edge. Folios cleared the paper by about 9px. In the spread overview, prioritize folio placement over artwork text size.

## Motion & Micro-interaction

In `@experience/simulation.js`, fold scrubbing and camera manipulation update separate transforms. **Play** advances the fold with animation frames. When reduced motion is on, **Play** toggles between the two end positions without playback. Adjacent reader spreads can turn in 360ms with `cubic-bezier(.4,.06,.5,1)`. Update without the turn for direct jumps, when animation is disabled, or when reduced motion is on. Turning on reduced motion stops any active playback or page turn. The controls and folio readouts remain available without either animation.

## Components

**Press faces.** `.pf-faces.pf-both` places the press front and back side by side in the wide graphics pane. `@experience/production.css` stacks them at container widths of 400px or less. `.pf-plate-hit` marks an imposed slot on its plate. A correction applies to that slot, not to the reader spread or camera.

Show 12px screen-only page numbers on the press slots beside their physical faces. Do not enlarge the printed plate digits or include the screen-only numbers in proof output. In the independent compact retest at 390px, Back position 2 remained selected in **Both** as Tab moved focus to a Front slot. Enter then changed the selection.

**Fold and reader.** `.sim-fold-stage` shows the fold angle and how the sheet lies, including which page is on the reverse of a leaf. `.sim-reader-stage` shows which pages face each other across the binding gutter. In the four-page simulation, pages 2 and 3 face each other, but page 1 is on the reverse of page 2. Orbit and Reset Camera change only the camera. They do not change the fold angle or page assignment. See the geometry and `spreads` in `@experience/simulation.js`.

## Do's and Don'ts

- Keep sheet side, selected slot, and bound folio in their own places. A press-side label is not a page-order cue.
- Keep proof output tied to the committed job. A view change is not a change to imposition.
- Use the text readout and physical edges as well as color. Do not use pale tint alone to identify the active slot.
