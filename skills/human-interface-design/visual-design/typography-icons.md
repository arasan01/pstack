# Typography, symbols, and what the eye reads first

![Same recording metadata presented at equal prominence and with distinct title, metadata and playback time roles](../assets/appearance/type.webp)

Cover the duration in the right panel. What can you still identify? The title groups the recording with its take and format. Uncover the duration and watch where the eye lands. This hierarchy suits a playback decision. If the task were finding takes recorded at 96 kHz, those quiet format details would deserve their own aligned column.

## Choose roles using troublesome strings

| Role | Test content | Decision |
| --- | --- | --- |
| Item identity | “North entrance — rehearsal” and “North entrance — final” | Preserve the distinguishing suffix. For paths, consider middle truncation with access to the full path by keyboard and touch. For titled records consider a second line. |
| Changing measurement | −9.9, −10.0, −∞, unavailable | Reserve the sign and longest numeric field, use tabular figures when available, and keep the unit still. A disconnected input needs an explicit state. |
| Instruction or error | “Could not save the new name. Reconnect and retry.” | Allow wrapping before sacrificing the action or reducing type size. Anchor the message beside the affected item so its cause remains visible. |
| Dense command or shortcut | “Return to automation” beside a key chord | Keep command names aligned; put shortcuts in a trailing column. During resizing, preserve the actionable verb and make the full command reachable. |

Pick the smallest set of roles that explains the reading order. Size, weight, case, position and whitespace all contribute salience. If three levels already come from position and grouping, increasing every heading's size consumes room without improving retrieval. A thin face over a textured dark panel can look fragile even with good nominal contrast. Inspect real strokes at production scale. Compare numeral pairs such as 1/7 and 0/8 and file identifiers containing I/l/1. [Carbon typography](https://carbondesignsystem.com/elements/typography/overview/)

**Fit the script, not a nominal point size.** Compare “Input gain”, “入力ゲイン”, and the mixed value “入力 −12.0 dB”. Check ascenders, descenders, kana, fallback weight, minus signs, and line breaking at the same baseline. A fixed line box sized on Latin capitals can clip another script. Grow or reflow the row at large text sizes. In a transport clock use stable digits; in a reading view, inspect line length and line spacing across several paragraphs before choosing the font. Font coverage, style, and fit are separate decisions.

## Choose an icon by its possible interpretations

![Archive, Export, and Share shown first as unlabeled toolbar icons, then with the corresponding verbs](../assets/appearance/icons.webp)

On the left, predict where the file goes after pressing the upward arrow. On the right, Export distinguishes creating an output file from sharing the current item. If both workflows ultimately open similar pickers, name the outputs more precisely in the menu. A tooltip helps discovery with a pointer, while a persistent label or labeled overflow menu also reaches touch users. Provide an accessible action name in either presentation. [Microsoft icon guidance](https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/icons)

Design a family on the actual toolbar grid. Match stroke weight and open counters at the smallest supported size. A play triangle often needs different optical centering from a pause pair. Adjust the artwork inside a stable target and check at fractional scaling. Use filled/outline pairs only when users can distinguish selection from a different command. Mirror directional navigation when appropriate in a right-to-left layout; media transport and symbols representing physical objects require separate judgment.

**Acceptance task.** Show the narrow toolbar without tooltips and ask someone to export a copy while preserving the original. Record the first command chosen and what they expect next. Then try the task by keyboard and with enlarged text. A recognizable silhouette still fails if the verb, target, or consequence is ambiguous.
