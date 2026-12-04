# KDE Plasma · Read command scope in Dolphin

Choosing a folder in Places changes the location Dolphin displays. Selecting an item in the central file view determines the target of Rename or Copy. Detail view and the embedded terminal support other work at that location. [Official interface example](../catalog.md)

![Dolphin with a Places sidebar, current path and grid of file thumbnails](../../assets/screenshots/kde.webp)

Follow the path above the grid, then find Places on the left. Navigating to a place replaces the grid. Selecting a thumbnail sets a target inside it. Before enabling Rename, identify which item the command would affect. [KDE · Dolphin](https://apps.kde.org/dolphin/)

**Example.** In an asset manager, represent places, the current path, and asset selection separately. Up acts on the location. Rename acts on the selected asset. Give frequent context-menu commands a menu or keyboard route. If filtering removes the selection, disable commands that would still act on its former target.

**Density.** Follow KDE HIG grouping guidance by distinguishing spacing within a panel from spacing between groups. Use standard spacing units in Kirigami. In Qt Widgets, start with style metrics, palettes, and standard controls. Record the decision to follow KDE interaction conventions separately from the choice of Fusion borders and spacing in DESIGN.md.

**Check.** Navigate between places by keyboard, select several files, confirm the target count, perform the command, and undo it. After changing type size or colors, distinguish the current location, selection, and input focus.

[KDE HIG · Layout and navigation](https://develop.kde.org/hig/layout_and_nav/) · [Getting input](https://develop.kde.org/hig/getting_input/) · [Dolphin](https://apps.kde.org/dolphin/) · [Qt Widgets styles](https://doc.qt.io/qt-6/style-reference.html)

## Decide what to compress in a Fusion-style mixer

Consider monitoring 16 inputs with 448 logical pixels available below the header and above the footer. At 32 pixels per row, only 14 inputs fit. At 28, all 16 fit. Those two rows determine whether a peak on input 15 can be spotted without scrolling. If the measured label height at a larger text setting no longer fits a 28-pixel row, grow the row. These dimensions are a prototype budget, not KDE requirements.

Move shared units to column headers and align channel names, peak readings, and mute controls across rows. Changing digit counts must not shift Mute. At narrow widths, move routing settings into the selected row's detail. Moving peak and mute there too would separate identification from intervention. If text size and simultaneous visibility still conflict, compare a view that lets operators pin monitored inputs.

**Qt Widgets pitfall.** If a custom fader draws a Fusion handle but normalizes input as pointer position divided by total width, rendered and effective values diverge near the ends. Use QSlider or derive groove and handle subControlRect values from the same QStyleOptionSlider and map the actual handle travel. Preserve the pointer offset inside the handle so pressing near its edge does not jump the value. Include style direction information when testing inverted, vertical, and right-to-left layouts.

**Reproduce.** At 125% scaling, press the edge of a centered handle and release without moving. If the value changes, distinguish press from drag initiation. Drag to both ends and verify the minimum and maximum are reachable. Repeat after changing theme. [QStyle](https://doc.qt.io/qt-6/qstyle.html) · [QStyleOptionSlider](https://doc.qt.io/qt-6/qstyleoptionslider.html)
