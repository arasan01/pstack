---
name: ketchup-video
description: "Recap this chat in a short subtitled video with narration for Japanese recaps. List decisions and steps waiting on the user below the video. Use for skill:ketchup-video."
---

# Ketchup video

Follow [`skill:ketchup`](../ketchup/SKILL.md). Start after the last message the user wrote before `skill:ketchup-video`, even if that message was `skill:ketchup`. Replace the summary and visuals with a short subtitled video. If there's no change to show, skip the video and report only what still waits on the user or why there's nothing to recap.

Give the opening sentence, the embedded video, one line naming any remaining work you can do yourself, then the action items. Use the same option names in the video and reply. If rendering or verification fails, explain the failure in one line and give only the decisions and steps waiting on the user.

Create the storyboard, narration and video in a fresh local directory outside the repo. These files are the only exception to the read-only rule. Leave source captures untouched.

## Decide what the viewer should remember

Assume the viewer reopens the video weeks later without the chat, filename or accompanying reply. Use earlier material only to identify the subject, original problem or baseline needed to understand that news.

Start with the question the user was trying to answer. Write one sentence they should be able to say after watching, including any limit that changes the conclusion. Keep planning and review notes private. Show supporting evidence.

Name the subject and the problem in the first meaningful frame. Lead with the consequence. For a fix, show the failure and what now works. For research, explain what was measured before comparing results. For a choice, show the tradeoff on the same example and leave the decision in the reply. Skip the title card and the tour of your work.

Account for each request, including fixes, failures, work still running and checks still missing. Preserve the last confirmed state. Work awaiting the user's decision is still open. Group related outcomes by what they mean for the user. Never imply a causal link between unrelated results.

## Make the video stand alone

Give each new topic a concrete name. Introduce unfamiliar terms by what they do. Resolve references like “the other one” and “as before” on screen. Replace “now” or “latest” with a verified date or version when the distinction matters. Say when the baseline is unknown.

A caption like “It got 40% smaller” leaves the viewer guessing. If the evidence supports it, label a chart “Exported CSV size” and the two bars “Before compression · 10 MB” and “After compression · 6 MB”. The subtitle can explain why that matters. Never infer a speedup from file size.

## Build a storyboard

Make one still per scene using the final layout, labels and subtitle. One scene can be enough. Use at most ten. If independent outcomes still overflow, cover the most consequential ones on screen and summarize the rest in the opening sentence. Remove any scene whose absence leaves the viewer with the same understanding. See the [illustrative storyboard](storyboard.svg) for how a change in test coverage changes the conclusion. Its data is fictional.

Use the actual screenshots, recordings, diffs or data. Check each claim against its source. Keep units, denominators and conditions beside the result. Match captures to the state shown. Label a rolled-back preview as such. Crop private details from copies. If a visible change has no safe capture, state what's missing and what changed. Never reconstruct an unseen screen.

Give each still one focal point. Let the evidence fill the frame. Crop to the relevant detail, give it more space than the heading, and label it directly. Keep color meanings consistent and pair color with shape or text. Label untested cases explicitly. Remove decorative panels, repeated headings and progress badges that compete for attention. Avoid bullet lists, status lists, tables and disconnected boxes.

Keep shared objects in place. Plan what moves or changes and why. For a comparison, hold the baseline and scale steady. For a process, follow one item through each step. Show enough in the still to understand the result even if the viewer misses the motion. Cut cleanly when the subject changes.

Write one short subtitle per scene in the user's language. Explain the implication in plain words. Leave the labels to identify the evidence. Use a consistent strip below the picture, reserved for the subtitle. Check the smallest labels and the whole line at chat width. If they compete for space, cut words or zoom in.

## Use the thin glass theme

Default to [this storyboard](storyboard.svg) unless the user requests another style. Scale its `glass` group from 640 × 360.

- Drift one pale blue-gray curve over pearl by ±18 px on a smooth 22-second cycle. Keep the phase continuous across cuts. Honor reduced motion with a still backdrop.
- Fix one pane over it. Use a 28% white tint, a translucent rim under 1 px, 15 px corners and 9 px backdrop blur. Avoid shadows and nested panels.
- Keep evidence sharp and untinted. Use bold navy text (#112950) and blue accents (#0052b4). Separate subtitles with a hairline inside the pane. Hold all foreground elements still while reading.
- Preview both extremes at chat width. Reduce contrast or drift if the backdrop competes with content.

## Review before encoding

View the stills in order at chat width, including the subtitles. Check each still separately if a contact sheet makes text too small. For transitions that carry meaning, include a key frame. Keep explanations outside the frame out of the review.

When delegation is allowed and a fresh reviewer can see still images without inheriting the chat, send only the sanitized sequence. Withhold the chat, intended takeaway, sources outside the frame and author notes. Ask them to read it once and answer in their own words.

- What is this about and what problem was being solved?
- What changed, compared with what, and why does it matter?
- What visible detail supports that reading? What remains uncertain or undecided?
- Where did you lose the thread, miss a label or have to reread?

Otherwise do the same check yourself using only what is visible. Never require the user to review a draft. Point to the frame that supplies each answer. Treat a correct guess with no visible support as missing context. Compare the reading with the intended sentence and original evidence. If it implies more than was checked, misses a consequence or relies on hidden context, repair the first gap with a direct label, baseline or subtitle. Check the sequence again without an oral or written preface. Shorten or split crowded scenes. Drop unsupported claims and state material gaps. Proceed only when the visible story supports the conclusion.

## Render

After an interruption, check that the inputs still match the recap before reusing any frames. Never embed a partial file or a previous run's video.

Render one landscape MP4 using the reviewed stills and planned transitions. In every frame, the scene fills the area above the subtitle strip from edge to edge. Make the frames from the scenes, not a screen recording. Burn the subtitle into the frames so it stays visible for the entire hold. The hold starts when the scene is fully visible and excludes motion or fades into or out of the scene. Allow at least one second for every three words the scene adds, and give it more time if needed. Count the subtitle and any new or changed words compared with the previous scene, including changed labels. For the first scene, count all its words. Don't count words inside screenshots, but allow time to inspect the relevant detail. Time a comfortable reading of the whole scene. In languages such as Japanese, use that timing instead of splitting on spaces. Where words can be counted, keep the longer of the two times.

For Japanese recaps, add [local narration](narration.md) unless the user asks for silence. Keep subtitles, minimum reading times and backdrop motion. Report synthesis failures. Skip speech tools for silent videos and other languages.

Before embedding the video, check the encoded file. View one frame from each scene at chat size. Check that the subtitle is readable and doesn't cover anything. Match decoded frames to the fully visible foreground and subtitle to measure holds. Mask the backdrop and check its motion separately for jumps and flicker. Don't use a still-frame detector because it counts the faint ends of fades as still. Compare each measured hold with the planned reading time. If a scene is unreadable, fix it and repeat the checks. Review any revised stills before encoding again.
