---
version: alpha
name: Porcelain Index
description: Light project chrome that keeps the current file, symbol, and unsaved edit identifiable.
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

Porcelain Index is a light workstation for a developer tracing a symbol, comparing related files, or changing a build setting. Keep the original draft and editing position recoverable throughout that work. Navigator, document tabs, and Jump Bar answer three different questions: which source is indexed, which document is open here, and where in that document the editor is working.

Cool inset grays frame a nearly white editor. Fine dividers and small control corners keep the dense rows legible, while blue draws attention to the active Navigator control.

[Official workflow reference: the Xcode project window](https://developer.apple.com/documentation/xcode/configuring-the-xcode-project-window) informs the separation of navigator, editor panes, inspectors, and tabs. Open the [standalone entry](index.html) or the same project inside [Interface Studio](../index.html#app=project-workspace). This browser study does not build Swift, sign an archive, or connect to a device or distribution service.

## Colors

Keep the source nearly white and the navigator slightly cooler and darker. Show the current row in slate gray while focus is elsewhere. When the navigator owns focus, fill that row blue and use white text. A separate 2px outline identifies the focused control. Use the faint blue-gray current-line fill only within the code view. Keep metadata readable without giving it the weight of the filename.

Opaque token pairs in Chromium: navigator selection ink on slate is 11.59:1, white on the focused row is 5.31:1, and muted text on the editor is 5.57:1. These are selected pairs, not a whole-interface accessibility claim.

## Typography

Use 13px system UI text, 12px tab labels, and 11px Jump Bar labels. Use the monospace stack for source and line numbers. Keep their vertical advance at 21px so the caret, syntax, gutter annotations, and current line stay aligned. The readable code color belongs to the highlighted source layer. The actual text input lays the caret and selection over it.

## Layout

At desktop width, the 254px Navigator sits beside the editor. Keep the 37px tab rail directly above the 33px Jump Bar. Leave line numbers in a 46px gutter, with extra width only when the test control needs it. Put Canvas, Assistant, Inspector, and results beside or below the source according to the work; do not reserve empty space for them. The toolbar holds the project, scheme, destination, and run state apart from editor-local operations.

At 690px and below, widen the navigation rows to 32px. The Navigator and Inspector can cover the editor below the 43px tab rail and 40px Jump Bar. Keep the file crumb and symbol control in place, and make **Tabs** visible. Use a 36px gutter and 12px source with the same line advance. The study follows the app window's width inside Pearl rather than the size of the surrounding desktop.

## Elevation & Depth

Use the soft shadow only around the standalone work window. A selected tab has a faint inset edge and a small contact shadow within its rail. Use dividers for the Navigator, Jump Bar, and split panes instead of stacking cards around code. Remove the standalone border and shadow when Pearl already supplies window chrome.

## Shapes

Use 6px Navigator rows, 8px tabs, and 5px Jump Bar controls. Apply the 15px corner only to the standalone window. Source lines, line numbers, and split boundaries remain square to reinforce alignment.

## Motion & Micro-interaction

Update tab, Jump Bar, and caret without animation. A jump is successful when the relevant source line and selection appear, not when the whole pane moves. Use Back to reverse a wrong jump without changing the draft. Reduced-motion browsing keeps the compact tab list and the selected document usable.

## Components

- **Navigator.** Keep file-tree selection distinct from a Find hit. A result includes a file, line, and matching text. **Open in New Tab** changes the workspace arrangement without replacing the original tab or its draft.
- **Tabs and Jump Bar.** Put the pin and dirty mark next to the tab name, not in the window title. Keep the unsaved state with the document; keep the selection and scroll with its editing context. If two tabs show the same filename, **All Editor Tabs** indicates **Current Tab**, while the Jump Bar still locates the file and symbol.
- **Release status.** Keep the scheme and destination beside Run. Place the failed check and the setting responsible for it in their respective views. Organizer reports the local result, not a device build or a real release.

## Do's and Don'ts

- Keep filename, symbol, and unsaved state visible when the Navigator closes. Show focus, current document, and diagnostics with different marks.
- Use the full document rail for frequent navigation. Do not replace it with dashboard cards or hide tab identity when narrowing the window.
- Check that switching tabs and resuming the window in Interface Studio preserves the draft, selection, and scroll position. Run Release preflight separately to check the archive settings.
