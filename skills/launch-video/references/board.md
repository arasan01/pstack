# From a brief to a timed board

For each beat, write the following row and put the corresponding image beside it. Use contiguous time ranges with the out point excluded. Calculate each frame boundary as `round(absolute_seconds × fps)`. At 24 fps, 2.5 s starts at frame 60, counting from zero. Keep an inventory of sources and the takes actually used.

| In–out | Viewer question and exact copy | Composition, action and exit cue | Voice, effects and music | Frame and source |
| --- | --- | --- | --- | --- |
| Start–end | What becomes clear? What appears in type? | Where does the eye start? What moves? Where does it stop? | What is heard, and what makes room? | Panel ID, capture or mock, source time range |

## Feature release · Loopmark 2.0

**Fictional brief.** A musician practicing a riff can repeat one bar of a recording. Existing users already know the transport. A take showing someone hunting for the right start point could set up the problem, but it spends the opening on an old interaction. Lead with the moving playhead and a question instead.

**Direction.** Treat the screen like printed sheet music. Warm paper, ink, a single orange selection. Lock the four bars in place so the returning playhead is unmistakable. The selection color takes over the whole screen on the last cut. Let the riff do the talking. No narration, additional score or effects.

[Play the 15-second animatic with its synthesized test riff](../assets/loop.mp4).

![Six frames of a four-bar waveform. The second bar turns orange and plays three times. The playhead continues into bar three before an orange invitation.](../assets/loop.png)

| Seconds | Exact screen line | Picture and sound on the same clock |
| --- | --- | --- |
| 0–2.5 | Missed that riff? | Start in motion. Play bar one across the first quarter of the waveform. |
| 2.5–5 | Loop one bar. | Grow orange from the start of bar two over half a second. Hear the target phrase in full. |
| 5–7.5 | Hear it again. | Reset the head to the left edge of orange on the first note. Advance the pass counter. |
| 7.5–10 | One more time. | Repeat exactly the same samples. Keep the camera still through the third pass. |
| 10–12.5 | Keep playing. | Clear orange and play the next bar without a jump. This is the first new phrase since the selection. |
| 12.5–15 | Loopmark / Open a track and select a bar. | Cut to an orange field on bar four. Hold the name and action as the last notes decay. |

The [example renderer](../scripts/loop.py) draws the waveform from the audio and uses the same bar order for picture and sound. It needs Python 3.10+, Pillow 10.1+ and FFmpeg with libx264 and AAC. Run from the skill directory with fresh output paths. The first command uses an original synthesized test riff. The second accepts a prepared track.

```sh
python3 scripts/loop.py loopmark.mp4
python3 scripts/loop.py alternate.mp4 --source four-bars.wav
```

For a custom cue, prepare four clean bars in 4/4 at 96 BPM starting on the downbeat. Only the first ten seconds are used. Trim and check the loop seam first. The script neither detects beats nor adjusts tempo. Listen for clicks at 5 and 7.5 s and check the return at 10 s. The render is a concept animation. Replace it with a real recording to demonstrate a shipping feature.

For a Japanese cut, try 「今のフレーズ、もう一度。」→「ここを選ぶ。」→「もう一度。」→「あと一回。」→「そのまま次へ。」→「Loopmarkで小節を選ぼう」. Set a Japanese font, reflow and check each hold. The sample script draws its English board only.

## New product · the same idea for a first-time viewer

**Fictional brief.** Introduce Loopmark as a practice player to a guitarist who has never seen it. Use a 30 s film with recorded hands, real screen captures for the production build and a cleared guitar take. Keep the guitar neck and the timeline moving left to right. A short string sound connects the room and the recording.

| Seconds | Shot and transition | Spoken script or sound | On-screen copy |
| --- | --- | --- | --- |
| 0–4 | Tight on the fretting hand playing the difficult ending cleanly. Hold the last position. | Let the phrase ring. | “That last bar.” |
| 4–9 | Pull wide to reveal a phone on the music stand. The held finger leads the eye to the matching bar. | “Here's how I practiced it.” | “Loopmark · Practice player” |
| 9–14 | Cut on the tap to the screen recording. Keep both selection edges visible. | “I picked just these four beats.” Then clear the voice. | Use the real selection label. |
| 14–22 | Keep the phone and hand together. Show the same phrase restart. On the next pass the player joins in. | First the recording, then the guitar with it. No music bed. | Caption the change of source. |
| 22–27 | Release the loop on camera and play into the next line. Match the opening hand position. | Keep the room sound through the cut. | None |
| 27–30 | Wide rest on the stand with the product name clear of the strings. | “Try it with your track.” | “Loopmark · Open a recording” |

A 15 s recut can drop the room setup and one pass. Keep the category, selection, audible return and invitation. For a portrait cut, stack the neck above the screen and zoom the waveform to the selected bar plus its neighbors. Preserve both boundaries so the return stays visible.
