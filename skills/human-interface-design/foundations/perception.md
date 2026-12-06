# Visual search, memory, and motor effort

## Proximity, similarity, and common region

People infer which controls belong together from spacing, alignment, shape, and enclosing boundaries. If a label sits halfway between two knobs, move it closer to the knob it names. Align knobs of the same shape if they adjust related inputs. If a background encloses a different set of columns, it may suggest a conflicting group. Check how these cues group the controls before adding space throughout the layout.

Lay out frequency, gain, and Q for four EQ bands. For a task that adjusts Band 3, group its controls. For a task that compares gains, align gains in one column. If both tasks occur often, use a row for each band and a column for each parameter. Mark the selected row. Check whether users can find Band 3's controls and compare gains without losing track of the selected band.

## Visual search and competing demands on attention

An unusual color or orientation can draw attention. If red marks warnings, selection, recording, and decoration, the user still has to interpret each red mark. In a monitoring view, reduce routine motion and color saturation. Keep a stable indicator and the reason for it near the affected item. A user looking elsewhere may miss a brief red peak. If you use peak hold, make the held peak distinct from the current level.

## Recognition, recall, and external memory

Recognizing an option on screen takes different effort than recalling it without a cue. Keep input and output names together so users can spot the wrong pair without memorizing a route ID between screens. List a shortcut beside its menu item so users can look it up before they learn it by repetition.

![Windows NavigationView showing an icon rail with destination names hidden](../assets/screenshots/windows-compact.webp)

The rail in Microsoft's example repeats the same icon for each destination. Compare the third item with the [expanded pane](../designbook/platforms/windows.md). People who know the order can rely on position. For first-time users, test whether a distinct icon and a way to reveal its label help them find the destination. [Microsoft NavigationView](https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/navigationview).

## Fitts's law and the steering law

The time to acquire one target depends on the starting distance D and the effective target width W in the direction of approach. A common model is T = a + b log₂(1 + D/W). The coefficients a and b depend on the device and test conditions. At D = 240 and W = 12, the difficulty term is about 4.39. At W = 24, it drops to about 3.46. Compare these indices as measures of difficulty, not seconds. A larger drawing with the same effective width of 12 leaves the input geometry unchanged.

To reach a submenu, the pointer must follow a path that keeps the submenu open. The steering law describes movement through a constrained path. For a corridor of constant width, the relevant measure is its length divided by its width. Prefer native menu behavior if available. For a custom menu, you can project a triangle from the pointer's last position on the parent item to the two nearest submenu corners. While the pointer moves toward the submenu inside that triangle, defer hover activation of sibling items. Do not block clicks. Move the pointer diagonally into the submenu and check that it stays open. Then aim away from it toward a sibling item and check that the menu switches promptly. Test keyboard navigation without moving the pointer.

## Number of choices and search time

The Hick–Hyman law relates response time to uncertainty when users choose a known response to a stimulus. Item count alone does not tell you how long users need to interpret unfamiliar settings or find a command whose position they know. Dividing 20 actions into submenus of five can help when categories are clear. If users have to guess the categories, the same split can make them backtrack. Watch where users look for **Export Recording** the first time. Compare that with how experienced users invoke it repeatedly.
