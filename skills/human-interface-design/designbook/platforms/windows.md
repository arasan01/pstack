# Windows · NavigationView and command scope

Microsoft's NavigationView supports an expanded left pane, compact icon rail, minimal view, and top navigation. Choose using the narrowest supported window, destination name lengths, hierarchy, and how reliably users recognize the icons. Compare the official expanded and compact examples in the [catalog](../catalog.md).

| Expanded pane | Compact rail |
| --- | --- |
| ![Expanded NavigationView with labels](../../assets/screenshots/windows-expanded.webp) | ![Compact NavigationView with the same icons](../../assets/screenshots/windows-compact.webp) |

Compare the leading edge in both views. The rail saves horizontal space while keeping the icons in order. Cover the expanded view and try to name the third destination. Use that result to decide which labels must be recoverable. [Microsoft · NavigationView](https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/navigationview)

**Example.** Library, Devices, and Settings are destinations in a recording manager. Rescan Devices is an action on the Devices page. Putting it in navigation conflates the selected page with a running operation. Start scanning from a page command and show scanning, completion, and no devices found in the list.

**Back and focus.** Specify hierarchy expansion, page selection, and history independently. Loading a heavy page on every arrow-key focus change makes it costly to pass through destinations. Decide whether selection follows focus based on switching cost. When labels collapse, preserve accessible names and a way to expand the pane.

**Check.** Snap the window to a narrow width, open a child page by keyboard, go back, and widen it again. Check page heading, selection, and focus. In a contrast theme, verify that focus is distinguishable from selection.

[Microsoft Learn · NavigationView](https://learn.microsoft.com/en-us/windows/apps/design/controls/navigationview) · [Navigation history and backwards navigation](https://learn.microsoft.com/en-us/windows/apps/develop/ui/navigation/navigation-history-and-backwards-navigation)

## Give the pane and page content separate breakpoints

In Auto mode, WinUI NavigationView changes the left pane between minimal, compact, and expanded. Microsoft's example puts the intermediate range at 641–1007 effective pixels. Those defaults govern navigation. Table columns depend on the actual content space. [Microsoft adaptive behavior](https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/navigationview)

Suppose the measured content width is 600. Reserve 16 on each side, 168 for the row name, 96 for status, 88 for the value, 112 for last update, 64 for actions, and four gaps of 12. The total is 608, eight over budget. For incident detection, move last update to detail and show “30 seconds ago” in Status only for stale data. For an audit, keep the timestamp. Repeat the calculation with measured long Japanese input names.

**Reproduce.** Widen the window just past the point at which navigation expands automatically. The newly expanded pane can leave the table narrower even as the window grows. On both sides of that threshold check row selection, sort, and focus. If the focused column disappears, move focus to the same row's detail action. Basing columns on physical monitor pixels breaks this calculation under display scaling.
