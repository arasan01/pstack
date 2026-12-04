# Visual search, memory, and motor effort

## Proximity, similarity, and common region

People infer grouping from space, alignment, shape, and enclosing boundaries. A label halfway between two knobs can be readable yet ambiguous. Moving it closer to its knob supplies a proximity cue. Aligning knobs of the same shape helps readers recognize related inputs through similarity. A background enclosure spanning a different set of columns can suggest a conflicting group. Check whether these cues agree before increasing spacing everywhere.

**Observation exercise.** Lay out frequency, gain, and Q for four EQ bands. If the task is adjusting Band 3, group its controls. If the task is comparing gains, align gains in one column. When both are frequent, use rows for bands, columns for parameters, and mark the selected row. Required comparisons determine the layout axes.

## Visual search and competing demands on attention

An unusual color or orientation can stand out quickly. If red marks warnings, selection, recording, and decoration, finding red still leaves the user to decode its position and meaning. In monitoring views, subdue routine motion and saturation and leave a stable indicator and reason at the affected location. Someone looking elsewhere during a brief red peak may miss it entirely. With peak hold, distinguish current state from a previous event. Continuous animation and evidence users can find later serve different tasks.

## Recognition, recall, and external memory

Recognizing a visible candidate places different demands on memory from recalling it unaided. Making someone memorize a route ID on one screen and enter it on the next makes them carry system state. Keeping input and output names together helps users spot a wrong pair visually. Practiced shortcuts have value too: listing a shortcut beside its menu item gives users a path from recognition to fast recall.

![Windows NavigationView showing an icon rail with destination names hidden](../assets/screenshots/windows-compact.webp)

Try naming the third rail destination before revealing its label in the [expanded reference](../designbook/platforms/windows.md). The compact view preserves position and shape, but a new user may need the missing word to recognize the destination. [Microsoft NavigationView](https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/navigationview)

## Fitts's law and the steering law

Time to acquire a single pointing target depends on starting distance D and effective width W along the direction of approach. A common model is T = a + b log₂(1 + D/W), with a and b specific to the device and conditions. At D = 240 and W = 12 the difficulty term is about 4.39. At W = 24 it drops to about 3.46. These are comparative indices, not seconds. Enlarging the painted knob while leaving its effective width at 12 does not change the input geometry.

Reaching a submenu also requires the pointer to stay in a corridor that keeps it open. The steering law describes movement constrained along such a path. For a constant-width corridor, the ratio of length to width matters. If diagonal travel opens an adjacent menu, examine the allowed path and opening or closing delay before enlarging the final item's font. Traverse diagonally with a mouse and trackpad and count unintended exits.

## Number of choices and search time

The Hick–Hyman law relates response time to choice uncertainty when choosing a known response to a stimulus. Item count alone cannot predict time spent interpreting unfamiliar settings or selecting a practiced command by spatial memory. Dividing 20 actions into submenus of five can help if the categories are clear, or add round trips if users have to guess them. Compare first-time discovery of Export Recording with repeated expert use.
