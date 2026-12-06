---
version: alpha
name: Connection board
description: Inspect the legs of one rail journey and compare the time to board two trains at Hawthorn Junction.
colors:
  paper: "#FFFFFF"
  ink: "#212121"
  muted: "#595959"
  rule: "#DEDEDB"
  surface: "#F6F6F6"
  plan: "#EFEFEB"
  structure: "#A7AAA3"
  selection: "#C60018"
  route: "#1C594E"
  late: "#8C1635"
  exact: "#794900"
  focus: "#000000"
typography:
  comparison-copy:
    fontFamily: system-ui
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.35
  compact-journey:
    fontFamily: system-ui
    fontSize: 18px
    fontWeight: 700
    lineHeight: 1.15
  selected-leg:
    fontFamily: system-ui
    fontSize: 14px
    fontWeight: 750
    lineHeight: 1.35
  departure-clock:
    fontFamily: system-ui
    fontSize: 17px
    fontWeight: 750
    lineHeight: 1.35
  signed-margin:
    fontFamily: system-ui
    fontSize: 12px
    fontWeight: 700
    lineHeight: 1.35
  scale-endpoint:
    fontFamily: system-ui
    fontSize: 10px
    fontWeight: 400
    lineHeight: 1
spacing:
  compact-gutter: 12px
  wide-gutter: 20px
  plot-inset: 18px
  control-target: 44px
rounded:
  delay-select: 4px
components:
  journey-heading:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.compact-journey}"
  selected-leg:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.selected-leg}"
    height: "{spacing.control-target}"
  station-plan:
    backgroundColor: "{colors.plan}"
    textColor: "{colors.ink}"
  delay-select:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.delay-select}"
    height: "{spacing.control-target}"
  scale-endpoint:
    textColor: "{colors.muted}"
    typography: "{typography.scale-endpoint}"
  departure-clock:
    textColor: "{colors.ink}"
    typography: "{typography.departure-clock}"
  spare-margin:
    textColor: "{colors.route}"
    typography: "{typography.signed-margin}"
  exact-margin:
    textColor: "{colors.exact}"
    typography: "{typography.signed-margin}"
  missed-margin:
    textColor: "{colors.late}"
    typography: "{typography.signed-margin}"
  next-comparison:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.comparison-copy}"
---

# Connection board

## Overview

Open [Connection Board in Interface Studio](../index.html#app=connection-board). Westport and North Quay identify the journey. Hawthorn Junction identifies the change. The shell supplies the app title. The standalone page adds a gallery link above the same work area.

Train 0824, Walk, and train 1617 stay in order in one strip. Underline the inspected leg. Use its detail to identify the relevant time, platform, and direction or walking route. Keep one station plan in place as the emphasis changes. Neither inspecting a leg nor inspecting the next departure changes the planned train.

## Colors and type

Reserve rail red for the underline. Use green for the selected path and for spare time, amber for zero boarding time, and red wine for a deficit. Signed text and the interval fill distinguish the comparison states without color. Use system UI with tabular digits. Keep the 17 px departure times larger than service numbers and margins. Draw a 3 px keyboard outline distinct from the underline.

## Layout and material

Below 700 px, stack the leg strip, station plan, scoped detail, walking choices, and timetable. In frames at most 400 px tall, use an 86 px plan and a scoped detail at least 42 px tall. At wider widths, place the timetable beside the journey legs. The legend for both walking choices is independent of the inspected leg. Keep their native radio labels in view at entry.

Place **Sample arrival delay** directly above the walk and departure lanes, not in a separate inspector. When the experiment opens within a short window, scroll just enough to keep the control and result together if they fit. Keep ordinary vertical scrolling when the available height is smaller. Do not pin controls over the comparison.

Use matte surfaces. Two tracks, two platforms, and their connecting passages are enough to explain the plan. Emphasize the actual inbound approach, stairs or lifts, or outbound track. Do not add a camera or a second map.

## Time evidence

Use the same 14:10 to 14:46 scale and 18 px inset in all three lanes. The first lane joins a ring for arrival to a diamond for platform reach. The departure lanes repeat the reach diamond against their fixed square cutoffs. At equality the diamond and square share one x-coordinate but sit at different heights. The interval width is zero. Draw a solid interval for spare time and a hatched interval for a deficit.

At 14:22, say **No time to board** when the step-free walk reaches the original departure exactly. For a later reach, say **Misses 14:22**. Keep the original outcome and both signed margins visible when opening the 14:42 comparison. Show its service, platform, and departure time. Do not offer booking. **Back to departures** restores focus to the comparison row without changing the leg, route, or delay.

## Motion and scenario controls

Move the underline and crossfade the plan's paths over 160 ms. Walk or delay changes move the arrival and reach over 200 ms from their current positions. Both interval lengths follow the same moving reach. Keep the scale and both cutoffs fixed.

Skip motion when the user requests reduced motion. If the document is hidden or the shell deactivates the window, settle at the current selection and committed times. Returning does not replay motion or move focus. **On time** changes only the sample delay. **Reset scenario** restores the default route and delay immediately and closes the comparison without changing the inspected leg.
