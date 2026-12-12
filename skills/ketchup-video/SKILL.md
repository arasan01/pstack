---
name: ketchup-video
description: "Recap this chat in a short, silent video with subtitles. List decisions and steps waiting on the user below the video. Use for skill:ketchup-video."
---

# Ketchup video

Follow [`skill:ketchup`](../ketchup/SKILL.md). Start after the last message the user wrote before `skill:ketchup-video`, even if that message was `skill:ketchup`. Replace the summary and visuals with a short, silent video with subtitles. If there's no change to show, skip the video and report only what still waits on the user or why there's nothing to recap.

Give the opening sentence, the embedded video, one line naming any remaining work you can do yourself, then the action items. Use the same option names in the video and reply. If rendering or verification fails, explain the failure in one line and give only the decisions and steps waiting on the user.

Create the storyboard and video in a fresh local directory outside the repo. These files are the only exception to the read-only rule. Leave source captures untouched.

## Decide what the viewer should remember

Assume the viewer reopens the video weeks later without the chat, filename or accompanying reply. The recap boundary determines what counts as news. Use earlier material only to identify the subject, original problem or baseline needed to understand that news.

Start with the question the user was trying to answer. Write one sentence they should be able to say after watching, including any limit that changes the conclusion. Keep the planning and review notes out of the reply. Show the evidence that supports the conclusion.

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

Give each scene one short line of subtitles in the user's language. Explain the implication in plain words. Leave the labels to identify the evidence. Use a consistent strip below the picture, reserved for the subtitle. Check the smallest labels and the whole line at chat width. If they compete for space, cut words or zoom in.

## Use the thin glass theme

Use [these two frames](storyboard.svg) as the default visual reference unless the user requests another style. Keep the same light source, background and margins across the sequence. At 640 × 360, use the SVG’s `glass` group as a reusable base or reproduce it at the output scale.

- Let one pale pane float over broad blue and cyan curves. Blur only the background beneath it (13 px radius at reference size). Add a cool white tint around 65% opacity, a fine white edge and rounded corners. Leave a narrow clear margin so the change in focus is visible.
- Draw text and data on top at full opacity. Use a bold sans serif, navy ink (#112950) and blue emphasis (#0052b4). Preserve original colors and sharp edges in captures. Keep the glass off the evidence itself.
- Set white subtitles on a separate dark navy strip (#081a3d at about 82% opacity). Leave breathing room at both ends. At chat width, inspect the lightest and darkest areas behind text. Strengthen the tint or simplify the backdrop wherever a label loses contrast. If blur is unavailable, use a pre-softened background.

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

Render one silent landscape video, such as an mp4, using the reviewed stills and planned transitions. In every frame, the scene fills the area above the subtitle strip from edge to edge. Make the frames from the scenes, not a screen recording. Burn the subtitle into the frames so it stays visible for the entire hold. The hold starts when the scene is fully visible and excludes motion or fades into or out of the scene. Allow at least one second for every three words the scene adds, and give it more time if needed. Count the subtitle and any new or changed words compared with the previous scene, including changed labels. For the first scene, count all its words. Don't count words inside screenshots, but allow time to inspect the relevant detail. Time a comfortable reading of the whole scene. In languages such as Japanese, use that timing instead of splitting on spaces. Where words can be counted, keep the longer of the two times.

Before embedding the video, check the encoded file. View one frame from each scene at chat size. Check that the subtitle is readable and doesn't cover anything. Measure each hold by matching frames in the file to the fully visible scene. Don't use a still-frame detector because it counts the faint ends of fades as still. Compare each measured hold with the planned reading time. If a scene is unreadable, fix it and repeat the checks. Review any revised stills before encoding again.
