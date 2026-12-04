# Web applications

Treat a browser editor, dashboard, or admin screen as an application, not as a landing page. Start with what must survive navigation, refresh, narrow windows, or a slow request.

![Firefox Responsive Design Mode showing a narrow Mozilla Hacks page within a wider browser window](../assets/screenshots/web.webp)

The page heading wraps inside the narrow viewport while the surrounding browser stays wide. When testing your own app, resize that viewport with an editor open and check whether the focused field, its label, and its save action remain reachable. [Mozilla · Responsive Design Mode](https://firefox-source-docs.mozilla.org/devtools-user/responsive_design_mode/)

- Use semantic HTML first. A read-only data table remains a table even when it can sort via header buttons. Choose an interactive grid only when the work actually needs cell navigation, editing, or selection and you can implement the corresponding keyboard and focus model.
- Preserve meaningful URL, history, and deep links for navigable views when appropriate. Keep selection and draft ownership explicit. A direct link to a record should make sense without replaying the path that produced it.
- Let the content and container width determine layout changes. Keep essential comparisons available. A dense table may need a dedicated scroll area, persistent headers, or a focused detail view instead of turning every row into a card. Ensure sticky chrome does not cover keyboard focus.
- Make load, stale, empty, failure, and permission states distinguishable. Use inline errors near the affected fields and keep submitted input when retry is safe. If using optimistic updates, specify how a rejected update is disclosed and reversed.
- Verify browser zoom/reflow, focused elements inside scrolling regions, accessible names, reduced motion, keyboard alternatives to dragging, and the relevant WCAG success criteria and exceptions. Treat an automated accessibility scan as one check, not a conformance claim.

**Worked example.** On a routing dashboard, compare rows with a semantic table if users mostly read and sort. Use a keyboard-operated grid or a separate connection editor only if they frequently edit crosspoints. Keep source, destination, active state, and the selected batch scope legible while scrolling. After returning from a detail page, preserve filters and selection when that helps users resume their work.

Sources: [WCAG 2.2](https://www.w3.org/TR/WCAG22/), [WAI table pattern](https://www.w3.org/WAI/ARIA/apg/patterns/table/), [WAI grid pattern](https://www.w3.org/WAI/ARIA/apg/patterns/grid/), and [Carbon data table](https://carbondesignsystem.com/components/data-table/usage/).
