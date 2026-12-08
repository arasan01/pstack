# Find a design guide

## Guides by design decision

| Decision | Guide |
| --- | --- |
| Turn a short product brief into a working view | [A rehearsal move, from records to controls](../foundations/principles.md#derive-a-workspace-from-a-rehearsal-move) and [what to record in DESIGN.md](design-md.md#write-decisions-an-implementer-can-draw) |
| Decide which heading, field label, or instruction the user needs | [Screen words by purpose and state](../visual-design/typography-icons.md#decide-which-words-belong-in-the-screen) |
| Understand how an app organizes the task | [Application families](workspace-families.md) and [professional workspaces](pro-workspaces.md) |
| Decide who owns state, how a component behaves, or how users reach an action | [Interface design principles](../SKILL.md#interface-design-principles), [interaction states](../interaction/states.md), and [component patterns](../components/patterns.md) |
| Find why users miss or misread a control | [Findability](../foundations/findability.md), [interaction models](../foundations/interaction-models.md), and [perception](../foundations/perception.md) |
| Arrange content and controls | [Composition](../visual-design/composition.md), [density](../visual-design/density-direction.md), [type and icons](../visual-design/typography-icons.md), and [visual techniques](../tips/visual.md) |
| Use color, material, or motion | [Color and contrast](../visual-design/color.md), [material and light](../visual-design/material-light.md), [motion](../visual-design/motion.md), and [visual systems](../visual-design/system.md) |
| Choose an appearance for a new `DESIGN.md` | [Visual baselines](baselines/index.md) |
| Set axes, thresholds, units, missing values, or route states | [Data presentation](../visual-design/data-display.md), [quantitative examples](../visual-design/system.md), and [routing matrices](../components/patterns.md) |
| Design for touch, pointer, pen, or keyboard | [Input and feedback](../interaction/input-feedback.md) and [interaction techniques](../tips/interaction.md) |
| Find a screen to study or a task to perform | [Example catalog by task](catalog.md#choose-a-studio-example-for-a-visual-reference), [catalog by design question](catalog.md#choose-a-studio-example-by-design-question), and [Studio walkthroughs](industry-studio.md) |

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
