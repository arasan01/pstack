# Find a design guide

## Guides by design decision

| Decision | Guide |
| --- | --- |
| Understand a task and its application conventions | [Application families](workspace-families.md) and [professional workspace cases](pro-workspaces.md) |
| Define a state owner, component, or access path | [Design principles](../foundations/principles.md), [interaction states](../interaction/states.md), and [component patterns](../components/patterns.md) |
| Explain why a control is hard to find, understand, or reach | [Findability](../foundations/findability.md), [interaction models](../foundations/interaction-models.md), and [perception](../foundations/perception.md) |
| Choose grouping, density, typography, or icons | [Composition](../visual-design/composition.md), [density](../visual-design/density-direction.md), [typography and icons](../visual-design/typography-icons.md), and [visual techniques](../tips/visual.md) |
| Choose color, contrast, material, or motion | [Color](../visual-design/color.md), [material and light](../visual-design/material-light.md), [motion](../visual-design/motion.md), and [visual design](../visual-design/system.md) |
| Set axes, thresholds, units, missing data, or route state | [Data presentation](../visual-design/data-display.md), [quantitative examples](../visual-design/system.md), and [routing matrix behavior](../components/patterns.md) |
| Design a control for touch, mouse, pen, or keyboard | [Input and feedback](../interaction/input-feedback.md) and [interaction techniques](../tips/interaction.md) |
| Find a working example | [Illustrated catalog](catalog.md), [Studio tasks](industry-studio.md), and [Receipt library walkthrough](receipt-library.md) |

## Platform and host guides

| Platform or host | Guide |
| --- | --- |
| iOS | [iPhone](platforms/ios.md) |
| iPadOS | [iPad](platforms/ipados.md) |
| macOS | [macOS](platforms/macos.md) |
| Android | [Android and Material](platforms/android.md) |
| Windows | [Windows and WinUI](platforms/windows.md) |
| KDE | [KDE Plasma and Qt](platforms/kde.md) |
| Web | [Web](web.md) |
| OBS | [OBS docks, sources, filters, and live controls](obs.md) |
| DAW or audio plugin | [DAW and plugins](daw.md) |

Read both guides when a task crosses platforms or runs inside a host. Use Web and DAW for a plugin editor built with browser technology. For an OBS meter, use the host OS guide, the OBS guide, and [metering guidance](../tips/interaction.md).

## Reproduce a boundary case

- Music must keep reaching Master after you disconnect only its Broadcast send: [Monitor mix](examples/index.html#app=monitor-mix) and the [mixer component rationale](design-md.md#component-rationale-for-a-live-mixer).
- A clipped channel is below the fold: [Qt density and slider geometry](platforms/kde.md) and [meter states](../visual-design/system.md).
- Selected clips have different gains: [absolute and relative changes](platforms/macos.md).
- A source appears in preview and program: [OBS action scope](obs.md).
- Automation changes a band during a drag: [EQ coordinates and gesture ownership](daw.md).

[Architect](../../architect/SKILL.md) covers software boundaries and data ownership beyond the UI. [Deslop](../../deslop/SKILL.md) covers code and prose cleanup.
