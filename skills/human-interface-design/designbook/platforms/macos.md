# macOS · Navigator, document, and inspector

Distinguish document navigation from inspection of a selected object. Apple's HIG uses Keynote's slide navigator, presenter notes, and inspector to show how these views support the central canvas. Selecting a slide on the left changes the page you edit. Selecting a shape on the canvas changes the formatting options you see on the right. The two panes respond to different selections.

![CotEditor showing README.md selected in the file browser beside its Markdown source](../../assets/screenshots/macos.webp)

In CotEditor, the selected filename in the file browser also appears in the window title. The row identifies the open document even when you move the insertion point well below the top. Hide the file browser and check whether the title still identifies the document. [CotEditor · File Browser](https://coteditor.com/)

**Multitrack editor example.** Put project navigation on the left, the timeline in the center, and the selected clips' properties in the inspector on the right. When several clips are selected, distinguish properties with matching values from those with mixed values. Show which clips an edit affects. If no clip is selected, do not redirect clip commands to the document.

**Window and focus.** Let users hide auxiliary panes to make room for the canvas. Let them restore the panes from a menu or toolbar. Use the front document and keyboard focus to decide which menu items to enable and where shortcuts go. In a text field, **Delete** edits the text. It must not delete a selected clip.

**Retest the command target.** Open two documents. Hide the inspector and switch to the other document. Reopen the inspector, edit a value, then undo. Verify that both the edit and **Undo** affect the document you switched to.

[Apple HIG · Split views on macOS](https://developer.apple.com/design/human-interface-guidelines/split-views) · [Keynote working views](https://support.apple.com/guide/keynote/change-the-working-view-tanae4979928/mac) · [Keynote inspectors](https://support.apple.com/en-ca/guide/keynote/tan391376b09/mac)

## Editing gain for three selected clips

Set the clip gains to −12 dB for A, −6 dB for B, and 0 dB for C. The mean is −6 dB, which is also B's actual gain. Showing that value alone hides the fact that the selected gains differ. Show **Multiple values** in the numeric field. If the bypass values differ, use AppKit's mixed checkbox state. Show the selection count in the inspector heading. Keep the unit and the kind of edit visible at the field. [AppKit mixed state](https://developer.apple.com/documentation/appkit/nscontrol/statevalue/mixed)

| User intent | Command | Result for A, B, and C |
| --- | --- | --- |
| Set all three clips to the same gain. | Enter −3 dB in **Set Gain**. | −3 dB, −3 dB, −3 dB |
| Raise the gains without changing the balance. | Enter +3 dB in **Adjust Gain Relatively**. | −9 dB, −3 dB, +3 dB |
| Inspect the gains without editing. | Focus the field with mixed values and leave without editing. | −12 dB, −6 dB, 0 dB |

**Commit and cancel.** In this example, **Enter** commits the edit once and **Escape** cancels it. At the start of the edit, record the target IDs and original gains so one **Undo** restores all three values. If a target disappears mid-edit, stop the edit and show how many targets remain before restarting. Capping each clip separately can change their balance. If the command preserves gain differences, limit the adjustment to what all selected clips can accept and show the limit.

**Retest Undo after a selection change.** Select A, B, and C and adjust their gains by +3 dB. Select C alone and undo. Verify that A, B, and C return to −12 dB, −6 dB, and 0 dB. If only C changes, the edit did not retain its original targets.
