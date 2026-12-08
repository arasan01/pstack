# iPadOS · Preserve work as the window changes width

In an iPadOS split view, the selection in one column determines what the next column shows. In Mail, the selected mailbox determines the message list, and the selected message determines the message body. Use those dependencies to choose your columns. Display related columns together when people need to move between items or compare them.

![Keynote on iPad with an outline on the left and a column of slide previews on the right](../../assets/screenshots/ipados.webp)

Unlike the iPhone example, Keynote on iPad places a column of slide previews beside the outline. If the window narrows while someone edits a slide's third bullet, decide which slide stays visible. [Apple · Keynote on iPad](https://support.apple.com/guide/keynote-ipad/tan317e80e8c/ipados)

**Recording example.** In a wide window, show collections, recordings, and the waveform. At an intermediate width, hide the collections column first. At compact widths, give the waveform room. Restore the recording selection when the user returns to the list. To decide which columns to hide first, consider the usable width of each column and the information users need for their next decision.

**Drag and keyboard input.** If people can drag a recording to another collection, also offer a **Choose Destination** command. With an external keyboard, distinguish changing the selection within the list from moving focus to the detail.

**Retest column collapse.** Start renaming recording B. Narrow the window, then widen it. Check the draft and selection after each resize. Go back and check which screen opens. The two resize operations must not add duplicate detail entries to navigation history.

[Apple HIG · Split views on iPadOS](https://developer.apple.com/design/human-interface-guidelines/split-views) · [Sidebars](https://developer.apple.com/design/human-interface-guidelines/sidebars)

## Trace a draft through a column collapse

In a three-column editor, use `collectionID` for the selected collection and `recordingID` for the selected recording. Use `recordingID` to associate the draft with the recording whose name the user was editing. Track column visibility separately. In SwiftUI, `preferredCompactColumn` can specify which column appears when the split view collapses. The visible column cannot tell you which recording owns the draft. [NavigationSplitViewColumn](https://developer.apple.com/documentation/swiftui/navigationsplitviewcolumn)

| Action | Presentation | State to preserve |
| --- | --- | --- |
| In a wide window, select collection X and recording B. Type a name. | Three columns. The detail shows the draft name for B. | X, B, original name, and draft |
| Narrow the window while typing. | The detail for B stays visible. | Keep the draft and, where possible, the insertion point. Do not save. |
| Go back to the list. | You can identify B in collection X. | This example keeps the draft for B. If your product discards the draft at this step, document that behavior. |
| Widen the window and select B. | The existing detail for B opens. | Keep exactly one draft for B. The original name stays unchanged. |

Do not treat a column collapse as a cancellation. Count how many times the app saves as the window narrows. Check the input value as soon as you reopen B. A screenshot of the final wide layout cannot show whether the editor lost the draft or saved it too early.
