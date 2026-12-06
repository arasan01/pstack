---
version: alpha
name: Paper Register
description: Dark copy desk chrome around editable source, fixed layout, and checked-in proofs.
colors:
  primary: '#29292b'
  chrome-ink: '#e5e5e7'
  layout-paper: '#fffdf8'
  publication-ink: '#252924'
  source-proof-paper: '#fffefb'
  copyfit-ink: '#ffffff'
  overset: '#a6313e'
  fit: '#316950'
  port-ink: '#922634'
  port-paper: '#fffafa'
typography:
  chrome:
    fontFamily: Segoe UI, system-ui, sans-serif
    fontSize: 12px
    lineHeight: 1.35
  status:
    fontFamily: Segoe UI, sans-serif
    fontSize: 11px
    fontWeight: 650
    lineHeight: 1.3
  publication-paper:
    fontFamily: Georgia, serif
    fontSize: 13px
  source-proof:
    fontFamily: Georgia, serif
    fontSize: 15px
    lineHeight: 1.55
  source-proof-title:
    fontFamily: Georgia, serif
    fontSize: 25px
    fontWeight: 700
    lineHeight: 1.18
spacing:
  galley-gutter: 104px
  story-gutter: 74px
  compact-galley-gutter: 73px
  compact-story-gutter: 58px
rounded:
  toolbar-icon: 2px
  menu: 3px
components:
  workspace-chrome:
    backgroundColor: '{colors.primary}'
    textColor: '{colors.chrome-ink}'
    typography: '{typography.chrome}'
  layout-paper:
    backgroundColor: '{colors.layout-paper}'
    textColor: '{colors.publication-ink}'
    typography: '{typography.publication-paper}'
  source-proof:
    backgroundColor: '{colors.source-proof-paper}'
    textColor: '{colors.publication-ink}'
    typography: '{typography.source-proof}'
  fit-status:
    backgroundColor: '{colors.fit}'
    textColor: '{colors.copyfit-ink}'
    typography: '{typography.status}'
  overset-status:
    backgroundColor: '{colors.overset}'
    textColor: '{colors.copyfit-ink}'
    typography: '{typography.status}'
  overset-port:
    backgroundColor: '{colors.port-paper}'
    textColor: '{colors.port-ink}'
    width: 16px
    height: 16px
---

# Type Proof

## Overview

Paper Register describes the [admitted copy desk](experience/index.html). A production editor fits a checked-out story to a fixed frame and checks what a reader will get. Warm paper and serif publication type distinguish the composed page from compact sans commands. A dark desktop surround keeps editing controls legible without painting the proof with interface colors.

## Colors

Keep chrome and its raised tab strip opaque. Use white for the editable Galley and Story views and `#fffdf8` for composed Layout stock on the gray mat. A red overset meter, green fit meter, and blue two-part underset meter report different conditions. Use their text and counts to disambiguate them. Keep the blue tab selection and blue keyboard outline separate through geometry and position. See `@experience/workspace.css`, `@experience/views.css`, and `@experience/views.js`.

## Typography

Use the 12px Segoe UI stack for desktop chrome. The 11px Copyfit meter uses weight 650 and tabular numerals. Layout stock has 13px Georgia as its default, but headline and body frames use the story's composition settings. In the fixture, the headline uses Georgia and takes its applied size. Proof of source uses 15px Georgia at 1.55, with a 25px bold title and smaller sans line numbers. Do not apply the chrome type scale to the publication.

## Layout

Keep **Galley**, **Story**, and **Layout** above one scrollable view; the Copyfit meter stays below it. Galley follows the composed line boundaries and can show a 104px style and line-number gutter. Story wraps against the working width and has a 74px style gutter. At 460px and below these gutters reduce to 73px and 58px. At 720px the side panel becomes a narrow rail with an overlay when opened. The page and its frame coordinates do not reflow when the viewport shrinks. Layout scrolls, and zoom changes only the scale. See `.workspace-modes`, `#workspace-view`, and `.tp-pasteboard`.

At 390 × 844, independent visual replay found that the open Character panel covered the Layout frame and overset port while **OVER: 1 LINE** remained visible. After applying a size, use **Collapse panel** to inspect the frame and port directly without losing the fit state. The replay did not establish simultaneous compact adjustment and direct inspection.

## Elevation & Depth

The paper shadow is `0 2px 8px #25282d` in Layout. Menus use a separate shadow and opaque fill because they cover commands. Printed pages remove the Layout shadow. Do not give source rows shadows or separate containers for fit and overset copy.

## Shapes

`#workspace-modes button[aria-selected='true']` has a lower rule. Chrome focus uses a separate 2px `#81acfc` outline. The active Layout frame has a solid 1px outline. Keyboard focus uses a 2px dashed outline on that frame and a separate solid outline on the port. The port is a 16px square at the frame edge with a 4px hit extension on each side. Its plus sign and location name the omission even without color.

## Motion & Micro-interaction

The selected tab, composition, and overset cues change without an authored transition in the workbench or view styles. The independent visual replay with reduced motion observed no animation in those changes. The user can locate the frame and overrun from static cues.

## Components

**Copyfit boundary.** `.tp-copyfit-break` marks the limit in the source. A 3px `#ad343e` left rule marks overrun rows. In the 240px Night ferry fixture at 54px, the editable story still contains **Evening edition**. Only **Evening** fits in the Layout frame. The bottom Copyfit meter reports **OVER: 1 LINE** in a cell with a 104px minimum width, and the frame shows its overset port. At 34px both words fit. The port points to the source location, not to text that would print.

**Reader proof and source proof.** Use the checked-in revision for both. The reader proof composes only the fitted text and omits the port, frame outlines, rulers, and editor chrome. Source proof still shows the full checked-in copy, with optional line numbers, notes, or change marks where enabled. Neither proof consumes a checked-out draft. `@experience/proof.js` generates the proof, and `@experience/views.css` and `@experience/proof.css` supply the screen and print treatments.

## Do's and Don'ts

- Keep overrun words available in source, even if Layout cannot display them.
- Keep the frame and other stories fixed while checking a fit. Do not use zoom as a substitute for fitting copy.
- Check the reader proof and the source proof separately. A clear port on screen is not evidence that the omission is correct in print.
