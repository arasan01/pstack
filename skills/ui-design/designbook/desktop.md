# Desktop workspaces

A professional desktop UI often needs simultaneous context more than vertical breathing room. Choose density by the work. Comparing meters across channels needs aligned rows. Editing one item may need a larger canvas and a collapsible inspector.

## Build the window around its work

- Put commands in a stable menu, toolbar, or contextual surface according to scope and frequency. Provide discoverable equivalents for essential shortcuts. Don't intercept system or host shortcuts casually.
- Keep the primary work surface and current selection visible. Add an inspector when the user repeatedly edits the selection while looking at it. Add a dock only when its information genuinely needs to be concurrent or a user needs to retain the panel across tasks.
- Design the minimum usable window first. Move low-frequency actions into overflow, collapse secondary panels, and preserve a way to reopen them. Restore layout state separately from project data. Test with a missing secondary monitor, off-screen floating panels, and changed scaling.
- Align values and units between rows. Use smaller visual chrome or shared separators before reducing legibility or shrinking hit areas. Offer a density switch only where more than one use context justifies the extra mode.

## Respect platform conventions

| Target | Start from | Check before overriding |
| --- | --- | --- |
| macOS | System menus, toolbar, split view, sidebar or inspector, focus and shortcut conventions | Menu placement, full screen, keyboard-only navigation, appearance and accessibility settings |
| Windows | Windows design guidance and existing native or Fluent controls | Mouse, keyboard, touch where supported, scaling and window behavior |
| KDE or Qt | KDE HIG for conventions and Qt's style-aware controls for behavior | Keyboard order, compact and default density, palette changes, HiDPI and widget focus |

**Qt Fusion as a reference.** Fusion is a Qt Widgets style, not a universal desktop spec. For a Fusion-like look in another toolkit, choose the observable properties that help the task: compact rows, restrained separators, readable labels, clear selection and focus, and persistent controls. Tune tokens against real screenshots at multiple scale factors. Do not copy a fixed screenshot's pixel sizes or substitute custom chrome for native behavior without evidence.

**Check.** Repeat list → select → inspect → change → undo with keyboard only, then with a pointer. Shrink the window, detach or hide a panel if supported, and reopen the workspace. Verify that essential actions remain visible or discoverable and the primary viewport still has room.

Sources: [Apple HIG](https://developer.apple.com/design/human-interface-guidelines/), [Windows app design](https://learn.microsoft.com/en-us/windows/apps/design/), [KDE HIG](https://develop.kde.org/hig/), [Qt style-aware widgets](https://doc.qt.io/qt-6/style-reference.html), and [QDockWidget](https://doc.qt.io/qt-6/qdockwidget.html).
