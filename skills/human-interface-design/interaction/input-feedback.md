# Designing for a hand, a pointer, and a press

## Same parameter, different acquisition problem

A mouse user can point at a small EQ handle without covering the curve. Hover can show the value before a click. A finger covers the target and may land off-center. The same contact can start a scroll. On a trackpad, a two-finger scroll or pinch can compete with app gestures. Check whether the pen supports hover or only direct contact. Choose behavior based on what the current input method supports. A user can switch from mouse to touch on the same laptop.

| Task | Pointer path | Direct-touch path | Shared proof |
| --- | --- | --- | --- |
| Select one of two nearby EQ bands | Show the candidate on hover and select it on click. | Make the hit area large enough to select each band. If targets overlap, offer a band list or let the user choose between the candidates. Place the readout above or beside the finger, within the viewport. | Select the quieter band without changing either value. Record selections of the wrong band. |
| Make a fine adjustment | Let the user drag from the point they grabbed. Offer the platform's fine-adjust modifier when appropriate and show how to use it. | After selection, offer a larger adjustment area or a field for exact entry. Do not require a second finger or an unmarked long press. | Set the same exact frequency using each input method. Check that undo restores the previous value. |
| Navigate a scrollable control bank | Follow host conventions when wheel input over a value field could scroll the page or change the value. Make unintended edits reversible. | If both scrolling and adjustment use a vertical swipe, leave a lane for scrolling or require the user to enter an edit mode. | Start scrolling on a control and beside it. Check where scrolling works and whether either gesture changes a value. |

![Pointer and touch editors for the same EQ band, both set to 1,250 Hz](../assets/studies/frequency.webp)

Both EQ editors show 1,250 Hz. The pointer editor lets the user drag the value. In the touch editor, the user can tap a step button and lift their finger to read the new value. On the target device, check that the intended control responds and that one tap produces only one step.

Use the [hit-area principle](../../interface-design-principle-separate-hit-area-from-appearance/SKILL.md) when setting target boundaries. If separate targets do not fit in a dense mixer, show a detail view for the selected channel or offer a touch layout. Keep keyboard activation, visible focus, and a way to enter exact values when users switch input methods.

An earlier mixer study put the narrow fader cap over the meters and included both meter rails in its hit area. In that layout, start a drag on a rail beside the cap and check that only that channel changes. If the bank can scroll, swipe between channels and check that neither fader moves. The [current Monitor Mix specification](../designbook/examples/monitor-mix/DESIGN.md#elevation--depth) uses separate fader and meter zones.

For an overlapping fader, keep its position mark and hit area available at rest. Emphasize the mark on pointer approach or keyboard focus. Show the cap during a drag and update gain from the point the user grabbed. On release or cancel, restore the monitoring view without moving neighboring controls. Check that touch contact alone does not move the fader.

## Why a button feels pressed

Give a press an immediate cue on the button. A mouse switch supplies a physical click, but glass offers little mechanical travel. Show that the button registered the press without implying completion. If the command is pending, use a different cue.

| Event in a live mute control | Visible or tactile cue | What the application owns |
| --- | --- | --- |
| Down inside | Darken the face or shorten the shadow. Keep the focus outline and label in place. | Track whether the press can activate the control. Keep showing the mute state reported by the host. |
| Move out, cancel, or transfer the gesture to scrolling | Remove the pressed appearance when the press can no longer activate the button. | Follow native button tracking. A canceled press sends no command. |
| Valid release or keyboard activation | Clear the contact cue, if any. For an asynchronous command, show a pending cue beside the target. | Send one command. Do not dispatch it on both pointer-up and a synthesized click. |
| Host confirms or rejects | On confirmation, show the persistent **Muted** state. On rejection, show the state reported by the host and explain the failure. | Keep contact, the pending request, and the confirmed mute separate. |

Start with the platform button's activation behavior. Keyboard and assistive activation may have no pointer-down event. Specify exceptions for continuous actions. For example, a note may need to start on press and stop on release or cancellation. Waiting to start the note until release changes how the instrument plays. [W3C pointer cancellation](https://www.w3.org/WAI/WCAG22/Understanding/pointer-cancellation).

Where the platform supports haptics, use them for a meaningful event, such as passing a detent. Check whether the native control already emits a pulse. Do not add a second pulse for the same step. If you add sound, tie it to the same event and check whether it interferes with recording or monitoring. Turn off haptics, sound, and motion. The visible state and accessible value must still show the result. [Apple HIG: Playing haptics](https://developer.apple.com/design/human-interface-guidelines/playing-haptics).

Delay host acknowledgment in a fixture. Press the control, drag outside it, and release there. Check that the pressed cue disappears and that the app sends no command. Activate the control once and have the host reject the command. Record the first visual response, command count, pending cue, and final state. A recording can reveal a one-frame jump. Use a real touch device to check how much the user's finger covers and when the user feels a pulse. Repeat with the keyboard. Then use the mouse and switch immediately to touch.
