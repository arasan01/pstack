---
name: launch-video
description: "Plan, storyboard, direct, and render a product introduction, launch film, product showcase, feature demo, or release announcement. Use for skill:launch-video, 製品紹介動画, ショーケース動画, リリース動画, or their scripts and 絵コンテ."
---

# Launch video

Decide what someone should be able to point to, hear or try after watching. Build the film around that moment. Use the audience's language for copy, voice and captions.

Match the requested deliverable. For a concept or script, stop there. For a storyboard, include actual ordered frames with timing and sound notes. For a video, produce and check a playable export. A request to summarize the current conversation belongs to [`skill:ketchup-video`](../ketchup-video/SKILL.md).

## Find the shot that earns the claim

Read the brief, release notes, current build, brand files and available footage as applicable. Establish viewer, prior knowledge, placement, length, aspect, sound policy, product name, availability and one next action. Use project conventions first. If unspecified, start with a 30 s, 16:9 draft and state the assumption. Ask only for missing facts or assets that change the outcome. Work on independent scenes in the meantime.

- **New product.** Show a recognizable situation or desired result. Reveal the product in use, name the category before confusion sets in and show the same person or object benefiting. End with a way to try it.
- **Release.** Start at a step returning users know. Show the changed action and its consequence on the same input. Keep the version, eligible platform and rollout status where they affect the invitation. If the old flow is unknown, show the new path on its own. Group related changes into one task. Give unrelated features separate cuts.
- **Evidence.** Pair each line with a capture, measurement, sample or source. Distinguish a visible result from a performance promise. Keep real elapsed time for speed claims. Label time skips and simulations. Remove unverified claims. Keep private data out of recordings and clear the assets for the intended use.

Write one sentence in the viewer's words. Sketch two different openings, such as the finished result and the obstacle. Choose the one that gets the viewer to the evidence with less explanation. Test it alongside the actual post text at feed size.

## Choose a direction

Read the matching sections of [the nine film studies](references/films.md) for shot and sound cues. Choose one organizing idea. Borrow a second technique only if it solves a specific transition.

| What must come across? | Start here | What holds the film together? |
| --- | --- | --- |
| The tool behind an impressive result | 1 Surface or 3 Astra | Follow the same artifact across scales or from request to output |
| A workflow or several connected changes | 2 OneDrive or 8 LangEase | Keep one file, accent and screen location through each action |
| Finish, size or construction | 5 Bitkey wallet or 6 face unit | Preserve the silhouette, axis of rotation or assembly order |
| A voice, sound or performance | 4 Eleven v4 or 7 Chimera | Follow the breath or pass a line from host to sample |
| Credibility of a live interaction | 9 Y Combinator | Show the constraint and response in a continuous view |

For new references, inspect actual frames and sound where available. Log time, visible change, audible cue, interpretation and what to try. Separate observation from inference and disclose gaps. Design original shots, words and music.

Define the look in shootable terms. Pick a focal object, scale, lighting direction, palette, type hierarchy, movement rule and sound perspective. State what stays still. Prove the look on the hardest frame at delivery size. A busy backdrop behind a small result usually needs lower contrast or less motion.

## Direct a showcase

Start with a frame that could only belong to this product. Follow one detail from the finished work into the tool and back to the result. Choose the camera move by what the viewer needs to judge.

- **Appearance.** Follow a highlight, edge or texture across changes of scale. See how [Photo Editor](references/showcase.md#photo-editor-in-afternoon-light) carries a reflection from a lens to a print.
- **Quantity or position.** Lock the camera through the edit. Keep one unchanged point and a reference distance in view. Hide the callouts and check that the change still reads. See [Textile Designer](references/showcase.md#textile-designer-at-a-fixed-scale).

Fill the frame with the work or its surroundings. Avoid black backdrops, empty margins, fades through black and isolated logos on black by default. Keep real shadows and dark controls. Use a dark field only when the brief or the subject calls for it. Carry a surface, light source or moving shape through the last frame.

Before rendering the full cut, compare the opening, the hardest action and the sign-off side by side at viewing size. Then render a short stretch across the trickiest join. Check where the eye lands, which edges stay sharp and how the light moves. Fix a misplaced reflection, clipped label or drifting contact shadow before adding effects.

## Write and board the beats

Read [the worked scripts and timed board](references/board.md) when turning a brief into shots. Use a beat whenever the viewer learns something. Several beats can share one take.

1. Write the ending first. Work back to the minimum setup that makes it convincing. Budget real reading and listening time for the reveal and the last action.
2. Write the exact on-screen text, spoken line or silence, and visible action separately. Give the voice a reason to speak when the picture already explains the step. Read a scratch take aloud, trim formal phrasing and time the pauses.
3. Draw or capture each key state. Pair the frame with in/out times, viewer question, framing, start and end positions, source, sound and the cue for the next shot. Show both sides of a decisive change. Tie each cut to gaze, motion, shape, sound or a deliberate break.
4. Play the frames at their planned durations with temporary sound. Remove a beat and check what becomes unclear. Cut redundant beats. If the proof is rushed, drop a secondary claim before speeding up the action.

## Produce the cut

Use the project's editor or renderer. Keep captures, editable timeline, stems and exports separate. Write new outputs to a fresh work area. Never overwrite originals. For a runnable timing study see [the loop example](scripts/loop.py). It illustrates one fictional release, with its own art direction.

- Capture the real product at the target scale with clean demo data and handles on both sides. Record a full take before inserts. For hardware, lock exposure and axis across the wide view, touch and response. For UI, let the pointer arrive, act and clear the result. For code animation, derive each state from frame time, including pauses.
- Cut the primary action first. Match the proof frame to the board before adding type, light, transitions or texture. For vertical versions, recompose the focal area, caption lines and action around platform overlays. Check actual phone size.
- For music, use [the cue and mix guide](references/music.md), including the optional local ACE Music V1 Flash workflow. Keep speech, product sound, effects and music independently adjustable. Respect silence. Time subtitles to the final take.
- Export in the requested format. A common web default is H.264 MP4, yuv420p, constant frame rate matching the footage, fast start and AAC when sound is present. Omit the audio stream for silent delivery.

## Watch the export

Decode the file. Check dimensions, duration, frame rate, audio streams and the first and last frames. Play through every transition at normal speed. Check for clipped text, missing glyphs, black flashes, drift, clicks and buried speech. Watch muted for comprehension and listen without the picture for pacing. For sound-led products, ensure the muted view signals what to listen for. Check reduced motion when requested.

If the destination has a size cap, keep the master and [check the smaller copy](references/showcase.md#check-the-copy-people-will-watch) at its actual dimensions.

Can a cold viewer identify the product, what changed or became possible, the evidence and what to do next? Fix the first unclear beat and check the new export. Deliver the requested artifact with any assumptions, placeholders, rights questions or checks still open. When real material is missing, label a playable mock-up as an animatic and identify the shots to replace. A publish request is separate.
