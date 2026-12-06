# Windows · NavigationView and command scope

Microsoft's `NavigationView` offers an expanded left pane, a compact icon rail, a minimal view, and top navigation. Choose a presentation based on the narrowest supported window, the destination name lengths, the hierarchy, and whether users recognize the icons. Compare the official expanded and compact examples in the [catalog](../catalog.md).

| Expanded pane | Compact rail |
| --- | --- |
| ![Expanded NavigationView with labels](../../assets/screenshots/windows-expanded.webp) | ![Compact NavigationView with the same icons](../../assets/screenshots/windows-compact.webp) |

The compact rail keeps the destinations in the same order. The example reuses one icon for multiple destinations, so the icons alone do not identify them. In your app, check whether users can identify each destination before selecting it. [Microsoft · NavigationView](https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/navigationview)

**Recording manager example.** **Library**, **Devices**, and **Settings** are destinations. **Rescan Devices** starts an operation on the **Devices** page. Keep the command on that page. Use the list to show whether the scan is running, has finished, or has found no devices.

**Back and focus.** Specify separately how users expand the hierarchy, select a page, and move through navigation history. Loading a slow page on each arrow key press slows down keyboard navigation. Use the actual time it takes to switch pages to decide whether selection follows focus. When the pane hides labels, keep the accessible names and give users a way to expand the pane.

**Retest navigation at a narrow width.** Snap the window to a narrow width and open a child page with the keyboard. Go back, then widen the window. Check the page heading, selection, and focus after each step. In a contrast theme, verify that you can tell focus from selection.

[Microsoft Learn · NavigationView](https://learn.microsoft.com/en-us/windows/apps/design/controls/navigationview) · [Navigation history and backwards navigation](https://learn.microsoft.com/en-us/windows/apps/develop/ui/navigation/navigation-history-and-backwards-navigation)

## Give the pane and page content separate breakpoints

In **Auto** mode, WinUI `NavigationView` switches the left pane between minimal, compact, and expanded. Microsoft's example uses 641 to 1007 effective pixels for the intermediate range. Use the navigation thresholds for the pane. Base the table layout on the width that remains for page content. [Microsoft adaptive behavior](https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/navigationview)

Suppose the content area measures 600 effective pixels. Reserve 16 on each side, 168 for the row name, 96 for status, 88 for the value, 112 for the last update, and 64 for actions. Add four gaps of 12 pixels each. The layout needs 608 effective pixels, eight more than you have. If people use the table to detect incidents, move the last update to the detail view. Show "30 seconds ago" in **Status** only when the data is stale. For an audit, keep the timestamp in the table. Measure long Japanese input names and repeat the calculation.

**Retest at the expansion threshold.** Widen the window just enough for the navigation pane to expand. The wider pane can leave less room for the table even though the window grew. Check row selection, sort order, and focus on either side of the threshold. If the layout hides the focused column, move focus to the detail action in the same row. Use effective pixels for this calculation. Physical monitor pixels do not account for display scaling.
