# Typography, symbols, and what the eye reads first

![The same recording metadata at equal prominence and with distinct styles for the title, metadata, and playback time](../assets/appearance/type.webp)

Cover the duration in the right panel. The title still identifies the recording and groups it with its take and format. Uncover the duration. The prominent time helps users make playback decisions. If users need to find takes recorded at 96 kHz, give the format its own aligned column instead.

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

## Choose an icon by its possible interpretations

![Archive, Export, and Share shown first as unlabeled toolbar icons, then with the corresponding verbs](../assets/appearance/icons.webp)

On the left, predict where the file goes when you press the upward arrow. On the right, **Export** distinguishes creating an output file from sharing the current item. If the two actions open similar pickers, name their outputs more precisely in the menu. A tooltip helps pointer users discover an action. A persistent label or labeled overflow menu also helps touch users. Provide an accessible action name whether you use a tooltip or a visible label. See [Microsoft icon guidance](https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/icons).

Draw icons on the toolbar's actual grid. Match stroke weights and keep the openings in each shape clear at the smallest supported size. A play triangle may need a different visual offset than a pause icon. Adjust the artwork inside a fixed hit area, then inspect it at fractional scaling. Use filled and outlined versions for state only if users can tell that both represent the same command. Consider mirroring navigation icons in right-to-left layouts. Check media controls and symbols for physical objects separately.

**Acceptance task.** Show the narrow toolbar without tooltips. Ask someone to export a copy and preserve the original. Record the first command they choose and what they expect it to do. Repeat by keyboard and with enlarged text. If users misread the action, its target, or its result, recognizing the icon shape is not enough.
