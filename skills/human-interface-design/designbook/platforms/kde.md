# KDE Plasma · Read command scope in Dolphin

Distinguish the current folder from the selected file. In Dolphin, choosing a folder in **Places** changes the location. The selection in the file view determines what **Rename** or **Copy** acts on. The detail view and embedded terminal support other work at the current location. [Official interface example](../catalog.md)

![Dolphin with a Places sidebar, current path and grid of file thumbnails](../../assets/screenshots/kde.webp)

In the screenshot, the path above the grid identifies the current folder. Choosing a location in **Places** replaces the grid contents. Selecting a thumbnail sets the command target without changing the path. Before you enable **Rename**, check which item the command would rename. [KDE · Dolphin](https://apps.kde.org/dolphin/)

**Asset manager example.** Track places, the current path, and asset selection separately. **Up** acts on the path. **Rename** acts on the selected asset. Offer a menu or keyboard alternative for common context menu commands. If a filter clears the selection, disable any command that would act on the former selection.

**Spacing and style.** Follow KDE HIG grouping guidance: use different spacing within a panel and between groups. Use standard spacing units in Kirigami. In Qt Widgets, start with style metrics, palettes, and standard controls. In `DESIGN.md`, record the decision to follow KDE interaction conventions. Record the choice of Fusion borders and spacing separately.

**Retest command scope.** Use the keyboard to move between places. Select several files and check how many the command will affect before you invoke it. Undo the command. Change the text size or colors and check that you can still tell the current location, selection, and keyboard focus apart.

[KDE HIG · Layout and navigation](https://develop.kde.org/hig/layout_and_nav/) · [Getting input](https://develop.kde.org/hig/getting_input/) · [Dolphin](https://apps.kde.org/dolphin/) · [Qt Widgets styles](https://doc.qt.io/qt-6/style-reference.html)

## Decide what to compress in a Fusion-style mixer

Suppose a mixer monitors 16 inputs and has 448 logical pixels between the header and footer. At 32 pixels per row, you can see 14 inputs. At 28 pixels per row, you can see all 16, including a peak on input 15, without scrolling. If the measured label height at a larger text size will not fit a 28-pixel row, make the row taller. These figures apply to the prototype, not to KDE in general.

Move shared units to the column headers. Align channel names, peak readings, and **Mute** controls across rows. Changing the number of digits in a reading must not move **Mute**. At narrow widths, move routing settings into the selected row's detail. Keep the peak reading and **Mute** in the row so operators can identify a problem and act on it there. If larger text and simultaneous monitoring still conflict, compare a view that lets operators pin the inputs they monitor.

**Range mapping in Qt Widgets.** A custom fader may draw a Fusion handle but calculate the value from the pointer position across the full control width. That calculation can report the wrong value near the ends. Use `QSlider`, or use `subControlRect` with the same `QStyleOptionSlider` to get the groove and handle geometry. Map values to the distance the handle can actually travel. Preserve the pointer's offset within the handle so pressing its edge does not change the value. Include style direction information when testing inverted, vertical, and right-to-left layouts.

**Retest the handle.** At 125% scaling, press the edge of a centered handle. Release without moving. The value should stay the same. If it changes, check whether the press or the start of the drag changes it. Drag to each end and verify that you can reach both limits. Change the theme and repeat. [QStyle](https://doc.qt.io/qt-6/qstyle.html) · [QStyleOptionSlider](https://doc.qt.io/qt-6/qstyleoptionslider.html)
