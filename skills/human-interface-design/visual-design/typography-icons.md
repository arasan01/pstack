# Typography, symbols, and what the eye reads first

![The same recording metadata at equal prominence and with distinct styles for the title, metadata, and playback time](../assets/appearance/type.webp)

Cover the duration in the right panel. The title still identifies the recording and groups it with its take and format. Uncover the duration. The prominent time helps users make playback decisions. If users need to find takes recorded at 96 kHz, give the format its own aligned column instead.

## Decide which words belong in the screen

Work from what the user can see at the moment they must decide. Keep the words and the space only when they have a job. Typography cannot make an unnecessary introduction useful.

| Candidate in a working screen | What to do instead |
| --- | --- |
| Window title **Room schedule**, followed by an app mark, **Studio operations**, **Room schedule**, and "View and manage rehearsals." | Keep the app identity in the window. Start the schedule with the date selector and room lanes. Keep the date: changing it changes the work. |
| **Booking information** above a single selected booking and **Details** above its start and end fields | Use the booking name once as the object's heading. Keep **Start** and **End** on the fields. Do not remove the labels along with the generic headings. |
| A **North quay** heading next to a switcher that also displays **North quay** | Show the name in the switcher, or keep the heading and label the button **Switch site**. Keep a heading for navigation where the screen needs one. |
| **Lecture archive** above shelves named **Demonstrations** and **Short introductions**, with **Select** in both the footer and the focused recording's resume cue | Let the shelves introduce the collection. Keep the recording titles, years, and durations on the cards. Put **Select** with the resume time and leave it out of the footer. |
| **0 recordings** next to "No recordings yet" | Show one empty state. Explain the next step if the user would not otherwise know what to do. Keep "Nothing matches this filter" distinct from "No recordings yet." |
| **Room status: Unavailable** in every row | Draw occupied intervals. For an attempted move, name the actual conflict beside that interval. Include the room, start, and end in its accessible description. A nonvisual user should not have to interpret a hatch. |
| "Use the controls below to choose the room in which to hold this rehearsal." | Label the field **Room**. If the user has no rooms to choose, say whether a filter excluded them or none have been added. Offer the matching next action. |
| "See how our preview preserves the original booking after a conflict." | Put this in the review notes. The user should be able to inspect the original booking in the schedule. |
| "The second legend is too faint to read" below an image in a proof comparison | Label the proof and magnification. Let the user judge the legend. Give people who cannot see it an equivalent description. |
| **Lighten return photo** with "Display only. Your original is preserved." | Use **Lighten return preview**. If a separate operation modifies the photo, name and distinguish that operation. |

Not every explanation is decoration. A visitor uploading a first document may need the accepted formats and size limit *before* picking a file. A deletion that also removes a shared copy needs an explicit consequence *before* commitment. A repeated "Saved" label on each line of an already saved document rarely earns the same space. Decide by state, familiarity, and cost of a wrong guess, not by a word limit.

Use the heading structure and landmark names that let people navigate with assistive technology. If a visible date, object title, or section name already identifies a region, use it to name the region. Do not invent a second visible title just to label the markup. Do not replace visible labels with icons or placeholders if people need the words to operate the control.

## Choose roles using troublesome strings

| Role | Test content | Decision |
| --- | --- | --- |
| Item identity | "North entrance — rehearsal" and "North entrance — final" | Keep the suffix that distinguishes each item. If you truncate a path in the middle, let users inspect the full path by keyboard and touch. For titles, try a second line. |
| Changing measurement | −9.9, −10.0, −∞, unavailable | Leave room for the sign and the longest value. Use tabular figures when available and keep the unit fixed. Label a disconnected input explicitly. |
| Instruction or error | "Could not save the new name. Reconnect and retry." | Let the message wrap before hiding the action or reducing the type size. Put the message next to the affected item so users can see what failed. |
| Dense command or shortcut | "Return to automation" beside a key chord | Align command names and put shortcuts in a trailing column. When the layout narrows, preserve the verb and keep the full command name available. |

Use the fewest type roles that make the reading order clear. Size, weight, case, position, and spacing all affect what people notice first. If position and grouping already distinguish three levels, larger headings can take up space without helping people find information. Thin strokes can be hard to read over a dark texture even at sufficient nominal contrast. Inspect the strokes at the size users see. Compare similar numerals such as 1 and 7 or 0 and 8, and test file identifiers that contain uppercase I, lowercase l, and 1. See [Carbon typography](https://carbondesignsystem.com/elements/typography/overview/).

To compare levels or follow movement, start with aligned scales and marks. Keep exact values available for calibration and inspection. In the [mixer](../designbook/examples/index.html#app=monitor-mix), hover over a channel name, tap it once, or give it keyboard focus. The mixer reveals gain in dB and peak readings in dBFS without moving the meter. The units are smaller than their values. For accessible readings, include the unit with each value. Show the numbers all the time only if the task requires exact values at a glance.

Choose typography for the work separately from typography for the controls. In a print proof, show the publication face at final size and use the platform's interface face for rulers, buttons, and navigation. An editor can use monospaced text for source code and proportional type for commands. Hide the decorative heading and inspect the same working state. If the selected file, edit value, or action becomes easier to find, reduce the heading's prominence.

**Fit the script, not a nominal point size.** Compare "Input gain", "入力ゲイン", and "入力 −12.0 dB" on the same baseline. Inspect ascenders, descenders, kana, fallback weight, minus signs, and line breaks. A line box sized for Latin capitals can clip another script. Let the row grow or reflow at larger text sizes. Use stable digits in a transport clock. For a reading view, inspect line length and spacing across several paragraphs before choosing a face. Check coverage, style, and fit separately.

## Choose type styles by platform

Use the system font and semantic text styles. Start with the role each piece of text has in the task. Keep the selected object and the values people act on easy to find. Keep row titles readable and use a quieter style for IDs, units, and times that only support scanning. Keep IDs and numeric columns aligned. Put a value back in the primary style when people use it to choose between rows.

| Host | Starting point | When space gets tight |
| --- | --- | --- |
| macOS | [Apple HIG Typography](https://developer.apple.com/design/human-interface-guidelines/typography) recommends 13 pt by default and a 10 pt minimum. Match native controls with the corresponding AppKit system fonts. Use a compact regular style for navigator rows and larger or heavier type for the inspector values people edit. | Keep the item name and editable values readable. Wrap or move supporting metadata instead of shrinking the whole pane. Check the actual Japanese and Latin text if both appear. |
| iOS and iPadOS | Apple's default **Body** is 17 pt regular and **Headline** is 17 pt semibold. Use **Headline** for primary labels and a smaller semantic style such as **Subhead** for supporting facts. Use Dynamic Type styles, not fixed point sizes. | At larger accessibility sizes, let rows grow and move dates or durations below the title. Keep the distinction between primary text and supporting facts and preserve access to the row action. See [the recording list example](../designbook/platforms/ios.md#reflow-a-recording-list-for-dynamic-type). |

For browser previews, use the platform roles as a reference. Do not copy native point sizes into CSS. Check the hierarchy at the intended size and with larger text.

## Choose an icon by its possible interpretations

![Archive, Export, and Share shown first as unlabeled toolbar icons, then with the corresponding verbs](../assets/appearance/icons.webp)

On the left, predict where the file goes when you press the upward arrow. On the right, **Export** distinguishes creating an output file from sharing the current item. If the two actions open similar pickers, name their outputs more precisely in the menu. A tooltip helps pointer users discover an action. A persistent label or labeled overflow menu also helps touch users. Provide an accessible action name whether you use a tooltip or a visible label. See [Microsoft icon guidance](https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/icons).

Draw icons on the toolbar's actual grid. Match stroke weights and keep the openings in each shape clear at the smallest supported size. A play triangle may need a different visual offset than a pause icon. Adjust the artwork inside a fixed hit area, then inspect it at fractional scaling. Use filled and outlined versions for state only if users can tell that both represent the same command. Consider mirroring navigation icons in right-to-left layouts. Check media controls and symbols for physical objects separately.

**Acceptance task.** Show the narrow toolbar without tooltips. Ask someone to export a copy and preserve the original. Record the first command they choose and what they expect it to do. Repeat by keyboard and with enlarged text. If users misread the action, its target, or its result, recognizing the icon shape is not enough.
