# Sixteen application families

Open the [local studio](examples/index.html) to try these original, simplified applications. Each entry isolates a consequential interaction. Choose a family by what the user manipulates, the evidence that must remain visible, and when a change takes effect.

## Edit an object in context

### CAD · Sketch plane

![Which dimension changes the bracket without moving its origin?](examples/studio/previews/sketch-plane.webp)

The anchored corner and dimension line share a drawing plane. Change the dimension while the origin stays still. A scale-to-fit camera during every edit would conceal the size change.

**Try it.** Set width to 67 mm, enable 5 mm snapping and verify 65 mm with the origin fixed. Disable snapping to restore 67 mm. [Open Sketch plane](examples/sketch-plane.html)

### Interior simulator · Room plan

![Does turning the sofa preserve the passage beside it?](examples/studio/previews/room-plan.webp)

The passage remains shaded as the furniture turns. The overlap is a relation between two objects, so show it in plan as well as in centimeters. A dimension list alone makes the user reconstruct the room.

**Try it.** At position 210, turn the sofa through 90°. The overlap disappears while its anchored corner stays fixed. [Open Room plan](examples/room-plan.html)

### Image editor · Light table

![Can the original be compared without losing the adjustment?](examples/studio/previews/image-light.webp)

The image owns the brightest area. Comparison temporarily changes the rendering while retaining the edited value. Returning from comparison must restore exactly the same picture.

**Try it.** Set brightness to 140%, compare with the original and return. The image and slider must recover the same edit. [Open Light table](examples/image-light.html)

### Game editor · Scene tree

![Does the inspector change only its selected entity?](examples/studio/previews/scene-tree.webp)

A scene node has three representations: tree entry, world marker and inspector value. Carry the same selection through all three. The coordinates of the other node must survive reselection.

**Try it.** Move Exit gate, reselect Player spawn, and verify that its world coordinate is still 52. [Open Scene tree](examples/scene-tree.html)

## Work against time

### Music production · Beat grid

![Which hits fall on the offbeat?](examples/studio/previews/beat-grid.webp)

Read time across the grid. Filled steps encode hits and the bottom marker encodes the playhead. Keep these channels independent so muting the current step does not appear to move transport. Play starts a synthesized kick loop after user activation.

**Try it.** Activate 1 &, advance one step, then mute that step. The playhead must stay put while Hit becomes Rest. [Open Beat grid](examples/beat-grid.html)

### Video editor · Cut room

![How does a ripple trim affect the next cut and total duration?](examples/studio/previews/cut-room.webp)

The viewer carries the preview time. The committed clips share one timeline scale and a dashed marker shows a proposed trim. Only Apply changes the following cut. The still-image fixture exercises edit timing without decoding video.

**Try it.** Preview 48 frames without moving the cut, apply once, then undo to the 120-frame sequence. [Open Cut room](examples/cut-room.html)

### DJ workstation · Mix booth

![Can headphones preview deck B while the audience hears only A?](examples/studio/previews/mix-booth.webp)

Each deck keeps its track name and BPM beside its platter. The headphone indicator belongs to that deck, while the master blend spans both decks. The visual rehearsal uses a linear routing model and does not output audio.

**Try it.** Cue B at the A endpoint and inspect unchanged master routing, then move the crossfader to the midpoint. The study visualizes routing only. [Open Mix booth](examples/mix-booth.html)

### Broadcast production · Cue desk

![Which scene will reach the audience?](examples/studio/previews/cue-desk.webp)

Two equal monitors invite comparison, but preparing a scene and sending it live have different consequences. Keep their labels in fixed positions and announce the new live scene by name.

**Try it.** Prepare Interview, verify Studio wide remains on air, take once, then verify Take is unavailable. [Open Cue desk](examples/cue-desk.html)

## Read and transform records

### Text editor · Margin notes

![Can one occurrence change while the identical phrase beside it survives?](examples/studio/previews/margin-notes.webp)

A match is a range inside the text, not an entire document. Show its actual selection before a replacement. Give identical occurrences distinct positions and keep surrounding words intact.

**Try it.** Advance to the second Rain, replace it and verify that the first occurrence remains intact. [Open Margin notes](examples/margin-notes.html)

### File manager · File bay

![Can a copy preserve the source and avoid a name collision?](examples/studio/previews/file-bay.webp)

Two panes make source and destination simultaneously inspectable. Place the collision suffix in the destination name. After Undo, compare both listings to see exactly which copy disappeared.

**Try it.** Copy Mix.wav into a folder already holding that name twice, then undo once. The original and first copy must survive. [Open File bay](examples/file-bay.html)

### Data analyzer · Cohort lens

![Does the highest count also have the highest conversion rate?](examples/studio/previews/cohort-lens.webp)

Swap the question from total conversions to conversion rate and the leading channel changes. A shared baseline reveals ranking, while the numerator and denominator explain it without making the reader estimate bar lengths.

**Try it.** Switch from count to rate. Referral overtakes Search, and its denominator remains visible after filtering. [Open Cohort lens](examples/cohort-lens.html)

### Spreadsheet · Cell book

![Which source value changes the extended total?](examples/studio/previews/cell-book.webp)

A selected cell, its stored value, a draft in an input, and a dependent formula are different things. Name the source address beside its value and identify the dependent address explicitly. Draft typing must leave committed totals untouched.

**Try it.** Edit B2 without applying and inspect the unchanged total. Apply zero and verify only D2 changes. [Open Cell book](examples/cell-book.html)

## Navigate and reconcile

### TV launcher · Orbit TV

![Does moving remote focus accidentally launch a channel?](examples/studio/previews/orbit-tv.webp)

Focus previews a channel. Enter opens it. Use the same directional grid after returning and restore focus to the original tile. A hero image unrelated to the focused channel falsely suggests that the preview is still on the old item.

**Try it.** Use Right then Down from Lunar atlas, open Slow cinema and return. Focus must land on the same tile. [Open Orbit TV](examples/orbit-tv.html)

### Smartphone home launcher · Pocket home

![Can a favorite change slots without opening it?](examples/studio/previews/pocket-home.webp)

Location becomes learned through repeated use. Reordering must be a visible mode with different consequences for the same tap. Verify that completing an arrangement does not launch either swapped app.

**Try it.** In Arrange, swap Notes and Maps. Finish arranging, open the first slot and close it. It should now be Maps. [Open Pocket home](examples/pocket-home.html)

### Financial tracker · Cashbook

![How does a pending purchase affect the projected balance?](examples/studio/previews/cashbook.webp)

Separate settled money from a forecast. Repeat the pending amount on its transaction so the reader can reconcile the total before and after settlement. Use a stable baseline and a minus sign even if color disappears.

**Try it.** Toggle pending off and on, then clear the purchase. Projected balance must never subtract the transaction twice. [Open Cashbook](examples/cashbook.html)

### SaaS operations · Service queue

![Does assigning a ticket remove only that ticket from the unassigned queue?](examples/studio/previews/service-queue.webp)

Subject lines can repeat across customers. Keep customer and ticket ID at the command boundary. When a filter removes the newly assigned ticket, name the completed target separately from the next selected ticket.

**Try it.** Filter to Unassigned, assign #104 and verify #105 becomes the next target. Return to All to confirm #104’s owner. [Open Service queue](examples/service-queue.html)

## Reference points

Compare the professional examples to the studies above. Resolve’s edit page groups viewers and timeline around a cut. Mixxx describes deck waveforms, cue points and the track overview. Android TV documents focus treatments for remote navigation. Godot documents how the Inspector presents the properties of the selected object. These products provide context for the design questions; the miniatures use local fixture behavior. [DaVinci Resolve](https://www.blackmagicdesign.com/products/davinciresolve/edit) · [Mixxx](https://mixxx.org/features/) · [Android TV focus](https://developer.android.com/design/ui/tv/guides/styles/focus-system) · [Godot Inspector](https://docs.godotengine.org/en/stable/tutorials/editor/inspector_dock.html)

The Earthrise photograph available in Cut room, Light table and Orbit TV is credited to NASA / Apollo 8 / Bill Anders. The orbital image is a source asset and the application screens are original compositions. [NASA image AS08-14-2383](https://images.nasa.gov/details/as08-14-2383)

The studio also includes NASA Apollo archive frames and the Webb Carina image from NASA, ESA, CSA and STScI. [Photograph and font credits](examples/studio/media/credits.html)
