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

## Overview

Press Slate describes the [admitted print workbench](experience/index.html), not the isolated four-page comparison. A print finisher checks where a correction lands on a press face, how the sheet folds, and which pages meet in the bound piece. These are three separate views of the same job. Compact square fields and flat specification panes leave the physical sheet as the one object that gains depth.

## Colors

The job tree and inspector use opaque near-white fields on gray panels. The yellow face band names the press side independently of a cyan slot selection. In the simulation, a dark fold stage makes the hinge visible. A pale blue reader stage leaves the two paper edges and gutter visible. Neither stage uses the artwork colors to encode selection. See `@experience/workbench.css`, `@experience/production.css`, and `@experience/simulation.css`.

## Typography

Use the system workbench face for controls and dimensions. The simulator title and reader folios use 650 weight at 12px and 11px respectively. Angle and face indicators use tabular numbers so the reading stays aligned during a change. Artwork typography belongs to the imposed pages, not the tools.

## Layout

At wide widths, `.wb-workspace` places the job tree, inspector, and graphics in one row with a common list below. At 760px or a viewport no taller than 460px, graphics and the list move below the two upper panes. At 520px the panes stack. The workflow strip scrolls rather than shrinking the labels to fit.

The simulation keeps angle or reader scrub below the stage. At 620px or a height no greater than 520px, `.sim-work` moves its tool rail above the stage. Keep the angle, visible-folio text, and reverse-page relation distinct at that size. The reader still shows facing pages together rather than splitting them into separate panels.

## Elevation & Depth

Use opaque panes for print controls. The floating simulator casts `0 11px 42px #17212c66` against a `#28333e60` backdrop. The reader's paper has its own `0 3px 7px #263f5c55` shadow, while the fold depicts the actual sheet planes. The pane frames do not each cast a shadow.

## Shapes

A square press slot follows the plate coordinates. The selected slot has a double inset edge. Keyboard focus is a separate dashed outline. On `.sim-art`, a 2px solid selection edge follows the paper and a dashed focus edge sits 3px inside it. Simulation controls use 1px corners, a 28px minimum height, and a 2px `#b7e8ff` focus outline on the dark rail. Workbench focus uses `#224b62`. Keep the hinge and the reader gutter as different boundaries.

With the page 2 face focused at 390 × 844, the independent compact replay found that the dashed focus edge stayed distinct from the selected edge. Folios cleared the paper by about 9px. The folio placement matters more than artwork text size in the spread overview.

## Motion & Micro-interaction

In `@experience/simulation.js`, fold scrubbing and camera manipulation update separate transforms. **Play** advances the fold with animation frames. On reduced motion, **Play** toggles the two end positions without playback. Adjacent reader spreads can turn in 360ms with `cubic-bezier(.4,.06,.5,1)`. Direct jumps, disabled animation, and reduced motion update without the turn. Changing to reduced motion stops an active playback or turn. The controls and folio readouts remain available without either animation.

## Components

**Press faces.** `.pf-faces.pf-both` places the press front and back side by side in the wide graphics pane. `@experience/production.css` stacks them at container widths of 400px or less. `.pf-plate-hit` marks an imposed slot on its plate. A correction applies to that slot, not to the reader spread or camera.

Show 12px screen-only page numbers on the press slots beside their physical faces. Do not enlarge the printed plate digits or include the screen-only numbers in proof output. At 390px in the independent compact retest, Back position 2 stayed selected in **Both** and while Tab moved focus to a Front slot. Enter then changed the selection.

**Fold and reader.** `.sim-fold-stage` shows the angle and material relation, including the page on the reverse of a leaf. `.sim-reader-stage` shows the facing relationship at the binding gutter. In the four-page simulation, pages 2 and 3 face one another, but page 1 is the reverse of page 2. Orbit and Reset Camera affect the camera, not the fold angle or page assignment. See the geometry and `spreads` in `@experience/simulation.js`.

## Do's and Don'ts

- Keep sheet side, selected slot, and bound folio in their own places. A press-side label is not a page-order cue.
- Keep proof output tied to the committed job. A view change is not a change to imposition.
- Use the text readout and physical edges as well as color. Do not use pale tint alone to identify the active slot.
