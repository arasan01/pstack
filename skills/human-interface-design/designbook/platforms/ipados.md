# iPadOS · Preserve work as the window changes width

In an Apple HIG split view, the parent selection determines the contents of the adjacent column. Map dependencies first, as in Mail's mailbox, message list, and message body. Showing these levels together speeds up moving between and comparing items.

![Keynote on iPad with an outline on the left and a column of slide previews on the right](../../assets/screenshots/ipados.webp)

Compare this with the iPhone example. The slide previews now form a column beside the text. Ask which slide should stay in view when the window narrows while someone is editing its third bullet. [Apple · Keynote on iPad](https://support.apple.com/guide/keynote-ipad/tan317e80e8c/ipados)

**Example.** A wide recording organizer displays collections, recordings, and a waveform. At an intermediate width, collapse the collections column first. At compact widths, give the waveform room, then restore the selected recording when returning to the list. Choose the collapse order from usable column widths and the information needed for the next decision.

**Input.** If dragging moves a recording to another collection, also provide a Choose Destination command. With an external keyboard, distinguish moving selection within the list from moving focus into the detail.

**Check.** Narrow and widen the window while renaming recording B. Trace the draft, selection, and return destination. Resizing twice should not insert duplicate detail entries in navigation history.

[Apple HIG · Split views（iPadOS）](https://developer.apple.com/design/human-interface-guidelines/split-views) · [Sidebars](https://developer.apple.com/design/human-interface-guidelines/sidebars)

## Trace a draft through a column collapse

In a three-column editor, represent selection with collectionID and recordingID. Associate the draft with recordingID and track column visibility separately. SwiftUI's preferredCompactColumn can specify which column comes to the front when the view collapses. The editor still needs the identity of the last edited object. [NavigationSplitViewColumn](https://developer.apple.com/documentation/swiftui/navigationsplitviewcolumn)

| Action | Presentation | State to preserve |
| --- | --- | --- |
| In a wide window, select collection X, select recording B, and type a name | Three columns, with B being edited in detail | X, B, original name, and draft |
| Narrow the window while typing | Detail B remains in front | Same draft and, where possible, insertion point. Do not issue a save. |
| Go back to the list | B is identifiable in collection X | This example retains B's draft. If the product discards it, specify that behavior here. |
| Widen again and select B | Show its existing detail | Exactly one draft for B. The original name has not been overwritten. |

A common failure is treating a column's disappearance as user cancellation. Inspect the number of saves when the window narrows and the input value immediately after returning to B. The final wide screenshot alone cannot distinguish correct restoration from a lost or prematurely committed draft.
