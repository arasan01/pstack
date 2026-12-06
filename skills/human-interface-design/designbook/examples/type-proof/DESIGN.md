---
version: alpha
name: Type proof
description: A linked galley with an editable print boundary and a fixed-measure newspaper proof.
colors:
  primary: "#245746"
  work: "#FAF9F6"
  work-ink: "#242522"
  source: "#FFFFFF"
  bench: "#ABA99E"
  bench-light: "#DDDAD1"
  paper: "#FFF1E5"
  press-ink: "#33302E"
  paper-rule: "#CCC1B7"
  paper-edge: "#A79A8D"
  trim: "#504840"
  selection: "#DADDD1"
  overset: "#A22C24"
  focus: "#173F81"
typography:
  interface:
    fontFamily: system-ui
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.45
  source-copy:
    fontFamily: ui-monospace
    fontSize: 16px
    fontWeight: 400
    lineHeight: 21px
  print-label:
    fontFamily: system-ui
    fontSize: 9px
    fontWeight: 700
    lineHeight: 1.3
  measure:
    fontFamily: ui-monospace
    fontSize: 11px
    fontWeight: 400
    lineHeight: 1.25
  masthead:
    fontFamily: Georgia
    fontSize: 28px
    fontWeight: 400
    lineHeight: 1.12
  body-print:
    fontFamily: Georgia
    fontSize: 11.5px
    fontWeight: 400
    lineHeight: 1.47
spacing:
  sheet: 592px
  source-rail: 300px
  edition-toolbar: 44px
  galley-line-index: 23px
  compact-source-editor: 66px
  compact-proof-minimum: 124px
  main-column: 240px
  pier-frame: 212px
  frame-height: 63px
  column-gap: 24px
  paper-side: 44px
  trim-offset: 8px
  bench-side: 20px
  bench-narrow: 12px
  trim-stroke: 1px
  overset-continuation: 10px
rounded:
  control: 3px
components:
  chrome:
    backgroundColor: "{colors.work}"
    textColor: "{colors.work-ink}"
    typography: "{typography.interface}"
  source-rail:
    backgroundColor: "{colors.work}"
    width: "{spacing.source-rail}"
  source-field:
    backgroundColor: "{colors.source}"
    textColor: "{colors.work-ink}"
    typography: "{typography.source-copy}"
  bench:
    backgroundColor: "{colors.bench}"
  bench-highlight:
    backgroundColor: "{colors.bench-light}"
  proof-sheet:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.press-ink}"
    width: "{spacing.sheet}"
  proof-edge:
    backgroundColor: "{colors.paper-edge}"
  proof-rule:
    backgroundColor: "{colors.paper-rule}"
  print-body:
    typography: "{typography.body-print}"
  masthead:
    typography: "{typography.masthead}"
  folio:
    typography: "{typography.print-label}"
  trim-mark:
    backgroundColor: "{colors.trim}"
    size: "{spacing.trim-stroke}"
  selected-frame:
    backgroundColor: "{colors.selection}"
  ruler-fill:
    backgroundColor: "{colors.primary}"
  unprinted-copy:
    textColor: "{colors.overset}"
  overset-continuation:
    backgroundColor: "{colors.overset}"
    width: "{spacing.overset-continuation}"
  measure-caption:
    typography: "{typography.measure}"
  lead-frame:
    width: "{spacing.main-column}"
    height: "{spacing.frame-height}"
  pier-frame:
    width: "{spacing.pier-frame}"
    height: "{spacing.frame-height}"
  focus-ring:
    backgroundColor: "{colors.focus}"
  command:
    rounded: "{rounded.control}"
---

## Overview

Use [Type proof in Interface Studio](../index.html#app=type-proof) to fit a headline into the City edition. The Linked Galley shows which words fit, where the first omitted word starts, and what the same article prints. The ruler and copyfit status describe the whole source, including words the frame omits. The proof only draws complete words that fit.

## Colors

Keep the pasteboard warm gray, the proof sheet pale rose, and the source rail off-white. The green measuring film composites at 24% opacity over the opaque sheet alone. The selection token records the resulting color on paper. Use green for the measured advance and red for overset copy and its port. Use dark graduations and a blue keyboard focus ring. Keep the labeled overage and the plus sign on the port so the red mark is not the only overset cue.

## Typography

Set the printed headline in Georgia at the applied size. Keep the source in 16 px monospace type with a 21 px line height. Source type stays the same when the print size changes. Use system sans for commands and monospaced numerals for measurements.

## Layout

At wide sizes, put the 300 px galley beside the proof. The galley lists the four articles in reading order and opens the current editor in place. At 939 px and below, put the editor above the paper excerpt. Keep the 66 px editor and a line for type feedback even when they have no overset or error to show. This keeps the paper in place as the result changes. Extra source lines scroll inside the editor. In a short window, scroll the workspace to move from the full galley controls to the proof. The two panes never overlap.

Keep the sheet 592 px wide and the two main columns 240 px wide with a 24 px gap. The pier headline frame is 212 px. Each headline frame is 63 px high, including room for accents and descenders at 54 px. **View zoom** at 125% enlarges the paper and its scroll extent. A 240 px frame occupies 300 screen CSS px, but its logical measure, applied type size, and result do not change.

## Elevation & Depth

The warm-gray pasteboard has a satin inset edge. The opaque proof has a one-pixel edge and a short contact shadow. Stay flat in the galley: a dashed rule and **Not printed** separate omitted source from the printable prefix. The rule and its label are not manuscript characters.

**Galley** shows the trim marks, selected frame tint, ruler, and overset ports. **Layout** removes those marks without changing the page or disabling frame navigation. Browser printing also removes the tools and pasteboard and prints the sheet at its unzoomed dimensions. Forced colors keep the paper outline, overset boundary, and ruler legible without relying on the lighting.

## Shapes

Keep the sheet and overset port square. The port marks a frame edge and is not a control. Use 3 px corners on commands.

## Motion & Micro-interaction

Editing source updates the ink and measurement together. A pending size leaves both unchanged until **Apply** or Enter commits it. **Cancel** and Escape restore the applied number and focus the size field without adding an edit.

Only the ruler width animates for **Fit** and **Restore**, for 140 ms. A reversal starts at the currently visible width. Edits, view changes, and zoom stop any old ruler animation. An inactive or hidden window and reduced motion use the committed width without animation.

**Fit** focuses **Restore**. **Restore** returns focus to **Fit** when available. **Undo** returns focus and selection to the current article's source. **Locate on page** reveals and focuses the current paper frame; editing does not recenter the proof. The Shell's window state does not move focus into the app.

## Voice & Content Strategy

Label the split **Not printed**. Give the precise overage or remaining width in pixels. Name the next committed size in the action, such as **Fit to 24 px**. If the headline still cannot fit at 18 px, show **Shorten copy; still overset at 18 px.** For an empty headline, show **Enter a headline.** A 240 px Night ferry example, `Evening edition today`, prints only `Evening` at 54 px. In the reference capture the full copy is 282.34 px over. At 24 px it prints in full with 7.84 px remaining. Browser font metrics can vary.

## Components

- **Edition toolbar.** The selector lists Night ferry, Budget hearing, Pier works, and Street market, with any issue on the corresponding item. **Next issue** visits overset or missing headlines and selects the omitted text when there is any. The compact toolbar shortens its label to **Next**.
- **Source.** The printable prefix and omitted suffix are parts of one plain-text headline. Both are editable. **Select overset** selects the exact source range, including the separator space. Copy and cut use source offsets, not the visual break. Text composition updates the proof and adds a single edit when the input commits.
- **Type controls.** The numeric field takes one integer from 18 to 54 px. **Fit** chooses the largest whole size that fits the unchanged headline. **Restore** returns the pre-Fit size. A new source edit or applied size invalidates that Restore on the edited article only.
- **Undo.** History belongs to each article. Undo restores the previous source, applied size, Restore point, and source selection. It does not change the active article, view, zoom, or unrelated pan. A pending size is not a committed edit.
- **Page proof.** Each headline frame opens the corresponding story in either view. The page preserves adjacent stories, image attribution, and the press layout. The ruler starts at the left frame edge and marks the right edge as the threshold. Its excess band continues at most 10 px into the gutter. A dashed continuation indicates that the band is capped.

## Do's and Don'ts

- Keep the editable copy, actual ink, and width result distinct. Do not cover printed glyphs with an editor.
- Do not print guides or use a stronger paper shadow to mark selection.
