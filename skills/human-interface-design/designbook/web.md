# Web applications

For a browser editor, dashboard, or admin screen, decide which state users need to keep when they navigate, refresh, or resize the window. Decide what they can still do while a request is pending.

![Firefox Responsive Design Mode showing a narrow Mozilla Hacks page within a wider browser window](../assets/screenshots/web.webp)

In Firefox Responsive Design Mode, the Mozilla Hacks heading wraps inside a narrow viewport even though the browser window stays wide. Use the viewport to test your own app at a narrow width. [Mozilla · Responsive Design Mode](https://firefox-source-docs.mozilla.org/devtools-user/responsive_design_mode/)

- Use semantic HTML. A read-only table with sort buttons in its headers is still a table. Use an interactive grid only if people need cell navigation, editing, or selection and you can implement the matching keyboard and focus behavior.
- Give navigable views meaningful URLs, history entries, and deep links where appropriate. Specify what state holds the selection and what state holds the draft. A link to a record should open a usable view without requiring earlier navigation steps.
- Base layout changes on the content and its container width. Keep essential comparisons possible. For a dense table, consider a dedicated scroll area, visible headers, or a detail view before turning each row into a card. Make sure sticky headers or controls do not cover the focused element.
- Distinguish pending requests, stale data, empty results, failures, and permission limits. Put field errors next to the affected fields. Keep submitted input when retrying is safe. If the app displays an update before the server accepts it, reverse the displayed change if the server rejects it. Tell the user that the update failed.

**Retest the editor.** Open an editor and focus a field. Narrow the viewport and check that you can still reach the field, its label, and its save action. Zoom the browser to check reflow. Move keyboard focus through scrolling regions. Check that the focused element remains visible. Verify accessible names, reduced-motion behavior, and keyboard alternatives to dragging. Check the applicable WCAG success criteria and exceptions. An automated scan alone does not establish conformance.

**Routing dashboard example.** Use a semantic table when people mainly read and sort rows. Use a keyboard-operated grid or a separate connection editor only if they frequently edit routing crosspoints. While they scroll, keep the source, destination, active state, and selection for batch operations identifiable. When users return from a detail page, restore the filters and selection if that helps them resume work.

Sources: [WCAG 2.2](https://www.w3.org/TR/WCAG22/), [WAI table pattern](https://www.w3.org/WAI/ARIA/apg/patterns/table/), [WAI grid pattern](https://www.w3.org/WAI/ARIA/apg/patterns/grid/), and [Carbon data table](https://carbondesignsystem.com/components/data-table/usage/).
