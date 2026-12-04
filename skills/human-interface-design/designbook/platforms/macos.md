# macOS · Navigator, document, and inspector

Apple's HIG uses Keynote to illustrate how a slide navigator, presenter notes, and inspector support a central editing canvas. Selecting a slide on the left changes the page being edited. Selecting a shape on the canvas exposes that shape's formatting on the right. Calling both sides “sidebars” obscures which selection drives each change.

![CotEditor showing README.md selected in the file browser beside its Markdown source](../../assets/screenshots/macos.webp)

Read the selected filename in the sidebar, then find it again in the window title. The row identifies the open document even when the insertion point moves far from the top of the text. Try hiding the sidebar and check which cue survives. [CotEditor · File Browser](https://coteditor.com/)

**Application.** In a multitrack editor, put project navigation on the left, the timeline in the center, and selected clip properties on the right. For multiple selections, distinguish shared and mixed values and show which objects an edit affects. An empty selection must not silently redirect clip commands to the document.

**Windows.** Let people hide auxiliary panes to enlarge the canvas and restore them from a menu or toolbar. Match menu enablement and shortcuts to the front document and keyboard focus. Delete in a text field should edit text rather than delete a selected clip.

**Check.** Open two documents. Hide the inspector, change the target, reopen the inspector, edit a value, and undo. Check that the edit and Undo affect the same document.

[Apple HIG · Split views on macOS](https://developer.apple.com/design/human-interface-guidelines/split-views) · [Keynote working views](https://support.apple.com/guide/keynote/change-the-working-view-tanae4979928/mac) · [Keynote inspectors](https://support.apple.com/en-ca/guide/keynote/tan391376b09/mac)

## Editing gain for three selected clips

Set clip gains to A = −12, B = −6, and C = 0 dB. Displaying their average, −6, would make a representative value indistinguishable from B's actual gain. Show “Multiple values” in the numeric field and use AppKit's mixed checkbox state for differing bypass values. Put the count in the inspector heading and keep units and edit semantics at the field. [AppKit mixed state](https://developer.apple.com/documentation/appkit/nscontrol/statevalue/mixed)

| User intent | Command | Result for A / B / C |
| --- | --- | --- |
| Set all three to one value | Enter −3 dB in Set Gain | −3 / −3 / −3 |
| Raise them while preserving their balance | Enter +3 dB in Adjust Gain Relatively | −9 / −3 / +3 |
| Inspect and leave | Focus the mixed field and leave without editing | −12 / −6 / 0 |

**Edit boundary.** In this example Enter commits once and Escape cancels. Capture target IDs and original values at edit start so one Undo restores three distinct gains. If a target disappears mid-edit, interrupt and show the remaining count before restarting. Per-clip clamping at an upper limit would change the balance. If the command promises to preserve differences, restrict the delta to what every clip can accept and show that limit.

**Acceptance exercise.** Select A, B, and C, adjust by +3, select only C, and undo. A and B must also return to their original values. Undo that affects only the current selection indicates that the edit did not retain its targets.
