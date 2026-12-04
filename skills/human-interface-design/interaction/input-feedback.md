# Designing for a hand, a pointer, and a press

## Same parameter, different acquisition problem

A mouse cursor can approach a tiny EQ handle without covering the curve, and hover can reveal a value before acquisition. A finger covers the contact area, lands with uncertainty, and may be starting a scroll. A trackpad is also indirect, but a two-finger scroll or pinch competes with app gestures. A pen may support hover on one device and only contact on another. Select interaction behavior using the actual event and capabilities. A touch-capable laptop can switch from mouse to finger mid-session.

| Task | Pointer path | Direct-touch path | Shared proof |
| --- | --- | --- | --- |
| Select one of two nearby EQ bands | Hover can identify the candidate; click selects. | Provide a forgiving acquisition area. If targets overlap, expose a band list or an explicit choice. Place the readout above or beside the finger and keep it inside the viewport. | Select the quieter band without changing either value. Record wrong-band selections. |
| Make a fine adjustment | Drag from the grabbed position. Offer the platform's discoverable fine-adjust modifier where appropriate. | After selection, provide a larger adjustment surface or a field for exact entry. Avoid requiring a second finger or a hidden long press for precision. | Enter the same exact frequency both ways, then undo. |
| Navigate a scrollable control bank | Wheel over a value field can compete with page scrolling. Follow host conventions and make accidental changes reversible. | Keep a scrolling lane or use an explicit editing surface when vertical parameter adjustment and vertical scrolling compete. | Start a scroll on and beside a control. Check for unintended edits and trapped scrolling. |

![Pointer and touch editors for the same EQ band, both set to 1,250 Hz](../assets/studies/frequency.webp)

Compare the ways to change 1,250 Hz. A pointer can drag the value. The touch version exposes discrete steps outside the value, so the finger can lift between changes and leave the readout visible. Check acquisition and accidental repeats on hardware.

Keep visual size independent from effective target size. Invisible expansion works only while neighboring targets remain distinguishable. For a dense mixer, increasing all hit regions until they overlap shifts the ambiguity into hit testing. Use a selected-channel detail view or a touch density option when the layout cannot accommodate separate targets. Retain keyboard activation, visible focus, and a route to exact entry across input changes.

## Why a button feels pressed

A press feels attributable to the hand when contact, visible response, and the resulting action have a coherent order. The mouse switch already supplies a physical click. Glass supplies contact but little mechanical travel, so immediate local feedback carries more of the explanation. A button can feel responsive while the command it triggered is still pending. Give those two events different representations.

| Event in a live mute control | Visible or tactile cue | What the application owns |
| --- | --- | --- |
| Down inside | Darken the face or shorten its shadow while keeping the focus outline and label position stable. | Track an armed press. Live mute state still comes from the host. |
| Move out, cancel, or transfer the gesture to scrolling | Remove the pressed appearance when activation is no longer armed. | Follow native tracking semantics. Cancellation emits zero commands. |
| Valid release or keyboard activation | End the contact cue. If the command is asynchronous, display pending feedback by the target. | Send exactly one command. Avoid a second dispatch from both pointer-up and synthesized click. |
| Host confirms or rejects | Show persistent Muted on confirmation. On rejection, restore the reported state and explain the failure. | A pressed face, a pending request, and a latched mute are three distinct states. |

Use the platform button and its activation behavior as the baseline. Keyboard and assistive activation may have no pointer-down phase. For continuous actions such as playing a note, sound may need to start on down and stop on release or cancellation; deferring the note until release would change the instrument. Specify that exception deliberately. [W3C pointer cancellation](https://www.w3.org/WAI/WCAG22/Understanding/pointer-cancellation)

Use haptics for a meaningful boundary, such as crossing a detent, where the platform supports them. Check whether the native control already provides feedback; a second custom pulse can feel like two steps. Couple optional sound to the same event and consider whether it interferes with recording or monitoring. With haptics, sound, and motion disabled, the visible state and accessible value must still convey the result. [Apple HIG: Playing haptics](https://developer.apple.com/design/human-interface-guidelines/playing-haptics)

**Playback test.** Delay acknowledgment in a fixture, press and drag out, then perform one valid press and reject it at the host. Compare input events, first visible response, command count, and final state. A recording can reveal a one-frame jump; a real touch device is needed to judge occlusion and tactile timing. Repeat with a keyboard and with touch immediately after a mouse interaction.
