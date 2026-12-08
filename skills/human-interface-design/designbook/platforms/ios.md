# iOS · Distinguish destinations from actions

Use tabs for destinations people revisit, such as **Library** and **Recording History** in an iPhone audio library. **Start Recording** changes recording state at the current destination. If **Record** is a tab, selecting it opens the recording screen. Pressing **Start** starts the recording.

![Keynote on iPhone with the selected slide above its editable outline](../../assets/screenshots/ios.webp)

In Keynote, the blue thumbnail identifies the slide shown in the outline below. Swiping across the thumbnails can reveal another slide. Tapping an outline row targets the text instead. The outline keeps its width for typing. [Apple · Keynote on iPhone](https://support.apple.com/guide/keynote-iphone/tan317e80e8c/ios)

- At compact widths, trace how someone using one hand gets from the library to the recording list and then to the recording detail. Give each screen a title and a standard way back. Decide which selection and scroll position to restore on return.
- When people rename a recording from its detail screen, keep the recording identifiable. If you use a sheet, specify what happens to the draft when users confirm, cancel, or swipe to dismiss.
- If Dynamic Type makes a title collide with its duration, move supplementary information to another line. Keep enough space around small touch targets. Check that VoiceOver identifies the recording name, duration, and selection state.

**Retest the rename flow.** At a large text size, open a recording with a long Japanese title. Start renaming it so the keyboard appears. Confirm the edit, return to the list, and find the same recording. Switch tabs and verify that the tab change does not start a recording.

[Apple HIG · Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars) · [Sheets](https://developer.apple.com/design/human-interface-guidelines/sheets) · [Typography](https://developer.apple.com/design/human-interface-guidelines/typography)

## Reflow a recording list for Dynamic Type

Test a row with a long Japanese meeting title, a duration of 1:02:59, a sync state, and a **Play** button. Reserve space for the **Play** target and the margins. Measure the title and duration in the remaining width. If they do not fit together, wrap the title and put the duration and sync state below it. Do not shrink all the labels to fit one line. In UIKit, scale custom fonts with `UIFontMetrics`. Enable automatic adjustment when the content size category changes. [UIKit text-size adjustment requirements](https://developer.apple.com/documentation/uikit/uicontentsizecategoryadjusting/adjustsfontforcontentsizecategory)

If the row opens the detail screen and its trailing button plays audio, make sure VoiceOver users can tell the two actions apart. Keep **Play** reachable when you group the row. Exposing every child can make VoiceOver repeat the title three times.

Right-align durations at ordinary text sizes so users can compare rows. At large sizes, show the part of the title that distinguishes the recording, even if the durations no longer align.

**Retest playback with VoiceOver.** Use two recordings with long names that differ only at the end. Ask users to select and play the second recording. Check which recording plays and whether the action opens its detail screen unintentionally.
