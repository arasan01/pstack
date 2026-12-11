---
version: alpha
name: Split Buffer
description: An editing workbench with independent editor positions and a shared file buffer.
colors:
  primary: "#84b3d8"
  focus: "#a9ceff"
  chrome: "#151617"
  activity: "#1b1c1d"
  sidebar: "#1c1d1e"
  editor: "#141516"
  tab: "#202122"
  divider: "#2b2c2e"
  ink: "#d9dbe0"
  muted: "#a8abb1"
  selection: "#2b353c"
  on-selection: "#eef3fa"
  detached-edge: "#53585f"
  change-mark: "#d8b984"
  breakpoint: "#f08f8f"
  execution: "#eecf79"
typography:
  interface:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: 13px
    fontWeight: 400
  path:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: 12px
    fontWeight: 400
  source:
    fontFamily: "ui-monospace, SFMono-Regular, Consolas, monospace"
    fontSize: 14px
    lineHeight: 1.48
rounded:
  button: 3px
  sidebar: 5px
  detached-group: 7px
spacing:
  command-bar: 41px
  activity-rail: 48px
  primary-sidebar: 226px
  source-row: 27px
  compact-source-row: 30px
  tab-bar: 37px
  breadcrumb-bar: 32px
  status-bar: 24px
  divider-hit-area: 8px
  compact-group-switch: 40px
components:
  active-file-row:
    height: "{spacing.source-row}"
    backgroundColor: "{colors.selection}"
    textColor: "{colors.on-selection}"
  active-tab:
    backgroundColor: "{colors.editor}"
  detached-editor:
    backgroundColor: "{colors.editor}"
    rounded: "{rounded.detached-group}"
---

# Editor Workspace

## Overview

Split Buffer lets developers switch between related files, search, and local changes without losing track of the editor they are using. When multiple groups show the same file, they edit one shared buffer. Each group keeps its own selection and scroll position.

Adjacent neutrals and thin dividers separate editor groups without competing with the source. Compact labels and a cool blue-gray active cue leave room for code and keep the current group identifiable.

The [Visual Studio Code workbench](https://code.visualstudio.com/docs/editing/getting-started/userinterface) is the reference for the Activity Bar, Explorer, tabs, editor groups, and other tools. Open the [standalone entry](index.html) or choose **Code Editor** in [Interface Studio](../index.html#app=editor-workspace). A detached group stays inside the workbench. It does not open an operating-system window. The local project does not connect to external services.

## Buffer navigation

Keep the Explorer, square tabs, preview italics, and independent group positions in `workspace.js` and `workspace.css`. At 390 px, switch groups above the editor.

A map in the outer margin shows the current buffer when the editor is wide enough to scroll. Drag or use the arrow keys to inspect the end of `overlay.js` without moving the caret. Preserve editing width in splits and when wrapping lines. The map tracks the visible lines of its own group.

## Colors

Light mode puts dark code on white beside a soft gray sidebar. Dark mode uses the tokens above for a near-black editor and a slightly lighter sidebar. Harbor Contrast strengthens dividers and uses an amber active edge in either mode.

Give the Explorer's current file a blue-gray fill. Keep the active group edge separate from the keyboard focus outline. Put the dirty dot in the tab control and the file-change mark in the sidebar. The round breakpoint and triangular execution pointer remain distinct without color.

In dark mode, opaque token pairs in Chromium measure 11.23:1 for selected file text, 7.34:1 for muted sidebar text and 11.28:1 for focus against the editor. This sample does not cover every syntax token or state.

## Typography

Use 13px system text for commands and Explorer rows and 12px for the file path. Keep editor text in a 14px monospace stack at a 1.48 line height. The compact editor uses 13px source by default. Italic type marks a replaceable preview tab. Kept-open tabs use upright text so the difference remains visible without tint.

## Layout

On desktop, put the 48px Activity Bar beside the 226px primary sidebar. Keep each group's 37px tab rail and 32px breadcrumb row next to its source view. Open the lower Panel and Secondary Side Bar only when needed. The 24px status bar reports workspace status or the current editor position. Support up to four editor groups in rows, columns, or a grid. Identify each group in its header and use a 2px visible divider inside an 8px resize target.

At 880px and below, replace the live grid with an **Editor groups** switcher and show only the active group. At 640px and below, move the Activity Bar to a horizontal row. Use 30px file rows and 40px group controls. Keep the active filename, path, and detached indicator visible. Use **Editor groups** to reopen a hidden detached group.

## Elevation & Depth

Use 1px dividers for attached regions. A detached group floats above the wide workbench with a 7px corner, border, and `0 10px 30px #000a` shadow. When the region takes focus, its border changes. In compact mode, the detached group occupies the active editor space without an overlap shadow. Its own header identifies the boundary instead.

## Shapes

Use 3px utility buttons and 5px sidebar corners. Keep tab rails and group dividers straight, so adjacent groups read as one workspace. Use a larger corner only for a genuinely separate panel or window.

## Motion & Micro-interaction

Split, hide, show, and reattach groups without animating the layout. The active edge and group name identify the current group. The focus indicator shows which control receives keyboard input. While moving an editor tab, underline the destination group rather than highlighting the whole panel. The compact workbench preserves group access and keyboard navigation with reduced motion.

## Components

- **Explorer and Activity Bar.** The pressed Activity Bar control identifies the tool shown in the sidebar. The current Explorer row identifies the open file. Switching sidebar tools must not replace the document under the caret.
- **Tab, path, and group.** Show the filename, path, and group together. Distinguish preview and kept-open tabs. Mark unsaved changes, the current tab in each group, and the active group separately. Put the dirty dot where the close icon normally sits. Reveal the close action on hover or keyboard focus.
- **Detached group.** Keep the group number and **Detached** visible. Keep **Hide Detached Group** and **Reattach to Grid** separate. Restore the same editor and selection on reopen or reattach; the next edit still acts on the shared file buffer.

## Do's and Don'ts

- Give source text priority over chrome. Use small, task-specific indicators rather than a full-width color banner or a card around each file.
- Do not use the active group edge as a substitute for focus. Do not treat a detached group as a duplicate file or a second Pearl window.
- Split `src/map/overlay.js` into two editor groups and set a different position in each view. Detach one group, hide it, then show it and reattach it. Check that both views keep their positions.
