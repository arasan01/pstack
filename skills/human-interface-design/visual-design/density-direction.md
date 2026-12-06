# Density, surfaces, and art direction

![The same three peak values in separate cards and in a table with one shared unit](../assets/appearance/density.webp)

Which channel is closest to clipping? On the left, each row repeats **Peak** and dBFS. The numbers start where their labels end. On the right, a shared header gives the unit once, and the values align for comparison. Use a card when the next action concerns one item with its own details or controls. Use a table when readers need to compare items. Compare errors at the same width before reducing the font size.

Align summaries with the values they summarize. In [Cell book](../designbook/examples/index.html#app=cell-book), align the sheet total with the trailing edge of the line amounts. If the total sits on a different edge, readers have to look outside the amount column to compare it with the rows.

## Choose density for familiarity and frequency

**Repeated work in a familiar tool.** Keep the controls and readings that operators compare visible together. Keep them in stable positions. Share units and group related controls instead of repeating labels or padding every control. Use an icon alone only if operators can recognize both the action and its current state without a tooltip. Provide an accessible name and a way to learn the command. When reducing text or space, preserve the hit area, warnings, and the identity of the affected item.

**Infrequent work with unfamiliar terms.** Show one decision at a time when later choices depend on earlier answers. State the question, the primary action, and its consequence. Separate the action from examples and secondary choices with spacing. Keep earlier answers visible when they affect the current decision. A first-time guest can confirm the appointment time and time zone before entering contact details. A scheduler comparing openings needs several days in view at once.

Choose density for each task. A live operator may mute channels all day but set up a new output once. Without a walkthrough or hover, ask an experienced operator to find a target and verify the result on two channels. Ask a first-time user to predict the effect before committing, then recover from a wrong choice. If people cannot identify an icon, change it or add a label. If a guided flow splits values that people need to compare, show the values together.

## Spend density where it buys simultaneous visibility

In a 320-unit dock, a 40-unit toolbar and a 24-unit header leave 256 units. Eight 32-unit rows fit. At 40 units per row, only six fit in full. The shorter rows help if the operator must monitor channels seven and eight alongside the rest. They hurt if touch users repeatedly hit the neighboring **Mute** button. Test a compact monitoring view with a separate editor for the selected channel. These dimensions describe the example, not platform target sizes.

Start with shared axes, aligned rows, and a few separators before adding nested panels. Use a line to connect a header to its columns or separate independent regions. If all lines have the same weight, a cell boundary can compete with the panel edge. Remove the inner borders but keep the boundary that marks the scroll or focus area. Check whether readers assign values to the wrong row. If alternating row colors help readers scan wide tables, test selection, warnings, and hover on both colors.

**Narrow layouts.** List what users must compare, which controls they must reach, and which commands can wait. At the minimum width, keep the values people compare together. Move setup commands to a labeled overflow menu before removing the status that tells users when they need those commands. Keep the active filter visible if its editor moves to a drawer. Restore selection, scroll position, and column widths when the window expands. Compare keyboard use in a narrow desktop window with touch use at the same width.

**Layout by task.** Use a list to find one item or a table to compare the same values across items. In the [mixer](../designbook/examples/index.html#app=monitor-mix), each channel strip groups its fader, meter, and **Mute** button while leaving neighboring channels visible. A compact overview with a separate editor can show more channels if operators can still find a target and verify the result without losing their place. Test the first lookup and a second change on another channel. Compare both layouts at the intended size.

## Give the product a recognizable visual voice

![One field recording in an archive listening room with a serif title and warm ground and in a dark recording console with a prominent time value](../assets/appearance/direction.webp)

Both views show the same recording, duration, and format. The archive gives the title the most space and sets it against a warm background. The console uses a smaller title and gives the changing time more emphasis. In an archive, people may browse by title. During playback, they may check the time repeatedly. Either style can suit either task if you change which information stands out.

Translate descriptions such as "quiet", "premium", and "technical" into visible choices. For an archive with a quiet appearance, try a warm neutral background, one title face, and a line between metadata rows. For a precision instrument, try a highlight on one edge of a frequently used control, an engraved scale, and less detail on neighboring controls. Highlights on every inactive control make the selected one harder to find. For a compact Qt dock, start with the host font, shared baselines, and small gaps between related controls. Make draggable dividers and boundaries between interactive regions easy to see. Inspect each treatment at rest and in an error state. See [Material and light](material-light.md).

**Direction review.** Use the same long title, clipping warning, time value, and minimum window size in each candidate. Ask what kind of tool each looks like and which detail gave that impression. Then time a lookup and count missed warnings. Record the chosen treatment in `DESIGN.md` as a rule with a counterexample. For example, reserve display type for archive titles and use the numerical type style for live readings.

## Separate the product from its presentation

On [Rex's product site](https://www.superlogical.com/rex), wallpaper and device images occupy most of the space and supply most of the color. The [release article](https://www.superlogical.com/updates/rex-available-to-everyone) uses a reading column and widens the layout to compare devices. In the app, small controls and pane boundaries leave room for the terminal. Program icons identify programs. Status marks and text indicate changes. When using Rex as a reference, do not copy the website's wallpaper into the workspace or use one color for identity, selection, and attention.

Compare input methods as well as widths. Rex shows several panes on Mac, a grouped session list and one task on iPhone, and parallel work with touch controls on iPad. When you change a layout, test which items users still need side by side, which can open in a separate view, and where focus returns. Keep the task the same across layouts. Check that users can still find the relevant menu, selection, or warning.

Use a reference to decide what deserves emphasis before borrowing type or color. An article can give the byline little emphasis. An application needs a readable filename when users rely on it. Build two versions with the same data and controls. In one, change only type and color. In the other, also move the action beside the information it changes. Try both at the minimum width. Prefer the version that lets users find the target, act, and see the result in the same region.

## Review the composition before reading the controls

Compare a source monitor, a ledger, and a floor plan at the same window size. Give the monitor's image the largest uninterrupted area. Align amounts along a common trailing edge in the ledger. In the floor plan, draw furniture and passages on the same coordinate system. If the screens look interchangeable after you swap their title bars, rearrange each screen around the work object: the image, the amounts, or the floor plan.

Render the default, busy, and post-commit views at actual desktop and phone widths. Ignore the sample photograph for a moment. Which choices about density, type, alignment, and edges still tell you what the tool does? In the [Light table](../designbook/examples/index.html#app=image-light), the source histogram sits outside the image so the editing context stays readable even with a nearly black photograph. Check the least legible view as well as the gallery image.
