---
name: ketchup-video
description: "Recap this chat in a short, silent video with subtitles. List decisions and steps waiting on the user below the video. Use for /skill:ketchup-video."
---

# Ketchup video

Follow [`/skill:ketchup`](../ketchup/SKILL.md). Start after the last message the user wrote before `/skill:ketchup-video`, even if that message was `/skill:ketchup`. Replace the summary and visuals with a short, silent video with subtitles. If there's no change to show, skip the video and report only what still waits on the user or why there's nothing to recap.

Give the opening sentence, the embedded video, one line naming any remaining work you can do yourself, then the action items. Use the same option names in the video and reply. If rendering or verification fails, explain the failure in one line and give only the decisions and steps waiting on the user.

## Slides

Use the screenshots, recordings, diffs, and data the work produced, not the chat's descriptions of them. Before making slides, write one sentence with the main point and one line per slide. Drop any slide that doesn't tell the user something new. Use at most 10 slides, and use fewer if you can. Keep the planning notes out of the reply.

Match each capture to the state it shows. A preview taken before a rollback can illustrate the rejected change, not the current screen. Crop private details out of copies before rendering. If that removes the evidence, omit the capture and explain the gap.

Make one point per slide. Keep the same picture across slides and change it as needed instead of switching to an unrelated picture. Use each color or shape consistently. Show the work in pictures, such as how a system works, a PR stack with each PR's state, a before and after of a fix, or options side by side. Point at what changed with arrows, highlights, and motion. Don't use bullet lists, status lists, tables, or unconnected boxes as slides.

Use as little text as possible. Put each label on the thing it names and use plain words, not tags like "Tests: pass". Don't describe what the picture already shows or repeat a fact across slides or in the text below the video.

Show the outcome for each request and say whether the work is done, still running, failed, or not checked. Don't mark work done if it still waits on the user. Show any bug you found and fixed. If a visible change has no screenshot, say so on its slide and name what changed on screen. Use only facts you have. Don't invent numbers or draw a screen you didn't capture.

## Subtitles

Give each slide a one-line subtitle of about ten words. State the slide's point in plain words, using only what the slide shows. Explain what the picture means instead of reading out its labels. Put the subtitle in a strip below the slide so it doesn't cover the picture. Keep the strip the same height on every slide and leave it empty apart from the subtitle. Use small text that is still readable at chat size.

## Render

Writing and rendering the video locally outside the repo is the only exception to the read-only rule. Use a fresh directory for this recap. Leave source captures untouched. After an interruption, check that the inputs still match the recap before reusing any frames. Never embed a partial file or a previous run's video.

Render one silent landscape video, such as an mp4, with motion between slides. In every frame, the slide fills the area above the subtitle strip from edge to edge. Make the frames from the slides, not a screen recording. Burn the subtitle into the frames so it stays visible for the entire hold. The hold starts when the slide is fully visible and excludes motion or fades into or out of the slide. Allow at least one second for every three words the slide adds, and give it more time if needed. Count the subtitle and any new or changed words compared with the previous slide, including changed labels. For the first slide, count all its words. Don't count words inside screenshots.

Before embedding the video, check the encoded file. View one frame from each slide at chat size. Check that the subtitle is readable and doesn't cover anything. Measure each hold by matching frames in the file to the fully visible slide. Don't use a still-frame detector because it counts the faint ends of fades as still. Compare each measured hold with the number of words the slide adds. If a slide is unreadable in that time, fix it, render again, and repeat the checks.
