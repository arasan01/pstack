# UI pattern catalog

These original schematic examples isolate one design decision per image. The captions give the task, the property to preserve, and a way to check it. Open the linked chapter for platform rationale and primary sources.

## Mobile · expand a selection into a second pane

![A narrow scene list beside a wide layout with Stage selected and its details visible](../assets/adaptive.svg)

Use when people repeatedly open sibling items. Fold or resize while editing Stage and confirm the same object and draft stay selected. [Mobile guidance](mobile.md)

## Desktop · bind the inspector to the selection

![Mic A selected in a source list, with Mic A named in the inspector showing gain and monitor](../assets/workspace.svg)

Keep the editing target legible when lists and controls share a window. Switch to Mic B with the keyboard and verify both the heading and the values follow it. [Desktop guidance](desktop.md)

## Web · keep comparable values on one axis

![Three source rows with aligned peak and status columns, including an offline source with no measurement](../assets/table.svg)

A shared header and aligned readings let an operator compare channels in one scan. An unavailable measurement gets a distinct state. Test at browser zoom with long source names. [Web guidance](web.md)

## OBS · show what will change before taking it live

![Slides staged under Preview, Camera under Program Live, with a separate Take slides live button](../assets/preview.svg)

Selection prepares a scene. A separately labeled action changes program output. Select Slides and check that Camera stays live until the operator commits. [OBS guidance](obs.md)

## DAW · pair direct manipulation with exact entry

![EQ band handle and curve beside the frequency and gain fields for that band](../assets/eq.svg)

Use a handle for a listening sweep and fields for precise recall. Type a frequency, drag the same band, then undo. Check the handle and fields agree throughout. [DAW guidance](daw.md)

## Delivering visual references

For a design proposal or DESIGN.md where geometry or state is hard to describe, include the relevant thumbnail next to its decision. Prefer a cropped project screenshot when the user supplies one, or draw a labeled schematic of the proposed state. Identify its provenance and the behavior a reviewer should check. Keep the caption readable without the image. When delivering outside this package, bundle the image alongside the document and link to that copy.
