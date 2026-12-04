# iOS · Distinguish destinations from actions

In an iPhone audio library, Library and Recording History are places people revisit, so they are candidates for tabs. Start Recording changes state at the current location. If Record is a tab, distinguish opening the recording screen from pressing its Start button.

![Keynote on iPhone with the selected slide above its editable outline](../../assets/screenshots/ios.webp)

Follow the blue slide thumbnail into the outline below. Horizontal swiping can reveal another slide while the outline keeps the width it needs for typing. A tap on an outline row and a swipe across the thumbnails have different targets. [Apple · Keynote on iPhone](https://support.apple.com/guide/keynote-iphone/tan317e80e8c/ios)

1. Trace the one-handed path from library to recording list to recording detail. At compact widths give each step a title and a standard way back. Decide which selection and scroll position to restore.
2. Keep the target visible when renaming it from detail. If using a sheet, specify what confirmation, cancellation, and swipe dismissal do to unsaved input.
3. When Dynamic Type makes a title collide with its duration, move supplementary information to another line. Preserve an adequate touch area around small controls. Make the row name, duration, and selection identifiable with VoiceOver.

**Check.** Open a long Japanese title at a large text size and bring up the keyboard while editing. Can the user confirm, return, and find the same recording? If switching tabs starts a recording, revisit the command assignment.

[Apple HIG · Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars) · [Sheets](https://developer.apple.com/design/human-interface-guidelines/sheets) · [Typography](https://developer.apple.com/design/human-interface-guidelines/typography)

## Reflow a recording list for Dynamic Type

Populate a row containing meeting title, duration, sync state, and Play with a long Japanese title and 1:02:59. Shrinking every label to keep one line defeats the user's text-size choice. Reserve space for the playback target and margins, then measure the title and duration in what remains. If they cannot coexist, wrap the title and move duration and sync state below it. In UIKit, scale custom fonts with UIFontMetrics and enable automatic adjustment when the content size category changes. [UIKit text-size adjustment requirements](https://developer.apple.com/documentation/uikit/uicontentsizecategoryadjusting/adjustsfontforcontentsizecategory)

If tapping the row opens detail and its trailing button plays audio, ensure VoiceOver identifies the target of each action. Grouping the row must not hide Play. Exposing every child can make users hear the title three times. Test two recordings whose long names differ only at the end.

**Record the tradeoff.** At ordinary text sizes, right-align durations for comparison across rows. At large sizes, prioritize the distinguishing title suffix over vertical alignment of the duration column. Ask users to select and play the second recording without inadvertently opening detail.
