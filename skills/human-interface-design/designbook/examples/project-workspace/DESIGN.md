---
version: alpha
name: Porcelain Index
description: Project chrome that keeps the current file, symbol, and unsaved edit identifiable.
colors:
  primary: "#2369d0"
  ink: "#25262b"
  muted: "#626773"
  surround: "#e9ebef"
  navigator: "#f2f3f6"
  editor: "#fdfdfe"
  divider: "#dfe1e6"
  current-row: "#dce2eb"
  current-row-focused: "#2468cf"
  on-current-row-focused: "#ffffff"
  current-tab: "#fafbfc"
  focus: "#286dd9"
  current-line: "#edf1f7"
typography:
  interface:
    fontFamily: "-apple-system, BlinkMacSystemFont, Helvetica Neue, sans-serif"
    fontSize: 13px
    fontWeight: 400
  tab:
    fontFamily: "-apple-system, BlinkMacSystemFont, Helvetica Neue, sans-serif"
    fontSize: 12px
    fontWeight: 400
  breadcrumb:
    fontFamily: "-apple-system, BlinkMacSystemFont, Helvetica Neue, sans-serif"
    fontSize: 11px
    fontWeight: 400
  source:
    fontFamily: "SF Mono, Menlo, Monaco, Consolas, monospace"
    fontSize: 13px
    lineHeight: 21px
  compact-source:
    fontFamily: "SF Mono, Menlo, Monaco, Consolas, monospace"
    fontSize: 12px
    lineHeight: 21px
rounded:
  standalone-window: 15px
  tab: 8px
  navigator-row: 6px
  breadcrumb: 5px
spacing:
  standalone-inset: 10px
  toolbar-wide: 52px
  navigator-wide: 254px
  row-wide: 24px
  row-compact: 32px
  tabs-wide: 37px
  tabs-compact: 43px
  jump-bar-wide: 33px
  jump-bar-compact: 40px
  gutter-wide: 46px
  gutter-compact: 36px
components:
  navigator-row:
    height: "{spacing.row-wide}"
    rounded: "{rounded.navigator-row}"
    backgroundColor: "{colors.current-row}"
    textColor: "{colors.ink}"
  current-tab:
    typography: "{typography.tab}"
    backgroundColor: "{colors.current-tab}"
    rounded: "{rounded.tab}"
  jump-bar:
    height: "{spacing.jump-bar-wide}"
    backgroundColor: "{colors.current-tab}"
    typography: "{typography.breadcrumb}"
---

# Project Workspace

## Overview

In Porcelain Index, a developer can trace a symbol, compare related files, or change a build setting without losing a draft or editing position. The Navigator identifies the indexed source, document tabs show which files are open, and the Jump Bar locates the current file and symbol.

Cool inset grays frame the editor. Fine dividers and small control corners keep the dense rows legible, while blue draws attention to the active Navigator control.

The [Xcode project window](https://developer.apple.com/documentation/xcode/configuring-the-xcode-project-window) is the reference for the separation of the Navigator, editor panes, inspectors, and tabs. Open the [standalone entry](index.html) or choose **App IDE** in [Interface Studio](../index.html#app=project-workspace). This browser study does not build Swift, sign an archive, or connect to a device or distribution service.

## Test failures

Keep the Navigator, pinned and replaceable tabs, Jump Bar, and source geometry in `workspace.css`. At 390 px, open the Navigator over the source. Keep keyboard focus separate from document selection.

The run control links to the report and shows live issue counts. Start with the failed Harbor test. Select the error count by pointer or keyboard to find the failing test without replacing a draft. Use a raised surface for scheme and destination, not for the code.

## Colors

Light mode uses the tokens above for a nearly white editor and a cooler gray Navigator. In dark mode, graphite controls sit above a deeper charcoal editor. Keep the simulated device and Canvas preview on their own appearance settings.

Show the current row in slate gray while focus is elsewhere. When the Navigator owns focus, fill that row blue and use white text. A separate 2px outline identifies the focused control. Use the faint blue-gray current-line fill only within the code view. Keep metadata readable without giving it the weight of the filename.

In Chromium, the light mode tokens measure 11.59:1 for Navigator selection text on slate, 5.31:1 for white text on the focused row, and 5.57:1 for muted text on the editor background. These measurements cover only the listed pairs.

## Typography

Use 13px system UI text, 12px tab labels, and 11px Jump Bar labels. Use the monospace stack for source and line numbers. Use the same 21px line advance so the caret, syntax, gutter annotations, and current line stay aligned. The highlighted layer supplies the visible code text. The text input draws its caret and selection over that layer.

## Layout

At desktop width, the 254px Navigator sits beside the editor. Keep the 37px tab rail directly above the 33px Jump Bar. Leave line numbers in a 46px gutter, with extra width only when the test control needs it. Put Canvas, Assistant, Inspector, and results beside or below the source according to the work; do not reserve empty space for them. The toolbar holds the project, scheme, destination, and run state apart from editor-local operations.

At 690px and below, use 32px navigation rows. The Navigator and Inspector can cover the editor below the 43px tab rail and 40px Jump Bar. Keep the file crumb, symbol control, and **Tabs** visible. Use a 36px gutter and 12px source with the same line advance. Inside Pearl, the breakpoint uses the app window's width, not the desktop's width.

## Elevation & Depth

Use the soft shadow only around the standalone work window. A selected tab has a faint inset edge and a small contact shadow within its rail. Use dividers for the Navigator, Jump Bar, and split panes instead of stacking cards around code. Remove the standalone border and shadow when Pearl already supplies window chrome.

## Shapes

Use 6px corners on Navigator rows, 8px on tabs, and 5px on Jump Bar controls. Apply the 15px corner only to the standalone window. Keep source lines, line numbers, and split boundaries square to reinforce alignment.

## Motion & Micro-interaction

Update the tab, Jump Bar, and caret without animation. Show the destination source line and selection so the developer can tell where the jump landed. Use Back to reverse a jump without changing the draft. The compact tab list and selected document remain usable with reduced motion.

## Components

- **Navigator.** Keep file-tree selection distinct from a Find hit. A result includes a file, line, and matching text. **Open in New Tab** changes the workspace arrangement without replacing the original tab or its draft.
- **Tabs and Jump Bar.** Put the pin and dirty mark next to the tab name, not in the window title. Keep the unsaved state with the document; keep the selection and scroll with its editing context. If two tabs show the same filename, **All Editor Tabs** indicates **Current Tab**, while the Jump Bar still locates the file and symbol.
- **Release status.** Keep the scheme and destination beside Run. Place the failed check and the setting responsible for it in their respective views. Organizer reports the local result, not a device build or a real release.

## Do's and Don'ts

- Keep filename, symbol, and unsaved state visible when the Navigator closes. Show focus, current document, and diagnostics with different marks.
- Use the full document rail for frequent navigation. Do not replace it with dashboard cards or hide tab identity when narrowing the window.
- Check that switching tabs and resuming the window in Interface Studio preserves the draft, selection, and scroll position. Run Release preflight separately to check the archive settings.
