# Direct a product showcase

## Photo Editor in afternoon light

[Watch the 20-second showcase](../assets/amber.mp4). Follow the light under the glass. The opening reflection, the editor and the print all show the same photograph.

![Six frames show the lens reflection, editor, temperature control, split comparison, prints and title on sunlit paper.](../assets/amber.jpg)

### Choose a detail that can carry a cut

The first experiment opened with a count of drum steps and a sequence of instructions. That gave a musician a way to follow the edit, but the opening depended on reading the labels. For this cut, the question was whether the picture could recover the warmth of one afternoon. The orange peel, the shadow behind it and the light through the glass give the viewer places to check.

Find that detail in the product material before choosing a camera move. A type designer might follow the inside curve of a letter from a printed poster to a control point. Keep that curve in the same part of the frame across the cut. If the shot still works unchanged with another product's screen pasted in, look for a more specific detail.

### Cut from the reflection to the print

This is a concept film for the [Designbook Photo Editor example](../../human-interface-design/designbook/examples/image-light/index.html). The Japanese voice opens with “あの午後の光、覚えてる？” It leaves the comparison quiet enough to judge the change.

| Seconds | Picture and direction | Sound |
| --- | --- | --- |
| 0–2.6 | Open close enough to see the glass reflected in the lens. Pull back until the rim separates from its shadow, then move through the aperture. | Ask the question over a rising synth figure. |
| 2.6–5 | Match the reflection to the photograph. Pull back far enough to see where the controls sit. | Land the shutter and bass together. |
| 5–7 | Follow Contrast from 0 to 18. Hold long enough to read the value. | “影は、少しだけ深く。” Keep the adjustment clicks low. |
| 7–10 | Enlarge Temperature over the photo as it moves from 0 to 20. Leave the peel and its shadow visible together. | “オレンジは、もうちょっと、あたたかく。” |
| 10–13 | Return to the editor. Move its Before/After divider across the same glass. Let the viewer compare both sides without a cut. | Leave the narration out. Cue the next shutter as the print appears. |
| 13–16.8 | Spread the prints across the lit surface. Keep the edited glass on top. Shrink that print toward the aperture mark. | “そう、この色。” Let the music rise. |
| 16.8–20 | Keep the paper in view as the mark takes the print's place. Hold the name in dark type. | Say the name once. Give the last note room to decay. |

### Build the illusion around real evidence

Capture the interface and the result together. Here, Playwright collected 86 states of the example in Chromium, including the adjustment values and divider positions. The comparison includes saturation at −10 as well as the contrast and temperature edits. Use a fresh capture if a control, reading or image changes.

The lens, paper around the comparison, floating prints and aperture mark are motion graphics. The enlarged slider is a crop composited in the edit. Return to the actual layout so the viewer can locate the control. Never present an editorial overlay as a feature.

On the Mac, Swift supplied the frame time and captures to a Metal shader. Try the same shot in your renderer.

1. Give the rim, aperture blades and glass separate surfaces. Map the actual photograph into the reflection. Offset the reflection as the view changes. Keep engraved letters attached to the rim.
2. Match the direction of the window light in the photo. Check the bright edge of the glass, the shadow under the rim and the paper between the prints. Let the contact shadow tighten as a print settles.
3. Focus on the object that changes. Keep digits and the divider crisp. Check the frames just before, during and after the shutter flash for a lost subject or a jump in scale.

Use the product's materials to choose the setting. This cut uses sunlit paper because the result is a print. A full-frame map could carry a route all the way into the title. A dark editing panel can stay dark inside either scene.

## Textile Designer at a fixed scale

In this 18-second film for [Designbook’s Textile Designer](../../human-interface-design/designbook/examples/loom-card/experience/index.html), one column disappears. Can you see which one? Compare the middle pair with the numbers covered.

![Six frames show interlaced yarn, a repeated motif, five columns then four at the same spacing, blue cloth and a title built from the motif.](../assets/meridian.jpg)

- **0–5 s.** Start close enough to see individual fibers crossing. Pull back to reveal the repeat. Trace the eight vertices of the [Meridian motif](../../human-interface-design/designbook/examples/loom-card/experience/documents.js) so its two small shoulders survive the cut to the drawing. Let plucked strings set the rhythm.
- **5–10.8 s.** Show the workspace, then crop the grid and the Columns field from the two real states. Hold the first motif still. At 7.8 s change 5 to 4. Leave the empty space on the right. Fitting each grid to the frame would make the spacing appear to grow. Wait until the change lands to say “間隔は、そのまま。”
- **10.8–18 s.** Show the layout on paper. Crop out the separate source block below the array or it looks like a seventeenth repeat. Let the cloth move again. Carry the motif onto the title and let the final note ring out.

Check the count against the captured rows and columns. Four rows give 20 motifs before the edit and 16 after it. The horizontal pitch stays at 52 mm. The large counts, pitch callout and gold measuring line are editorial graphics. The moving fabric imagines the finished piece. Keep that illustration outside the captured workspace so viewers can tell what the tool actually displays.

## Check the copy people will watch

Keep the full-resolution master. For a size limit in bytes, estimate the total bit rate as `8 × bytes ÷ seconds`. Subtract the audio rate and leave space for the container. Check the resulting bytes before delivery.

Both films target 5,000,000 bytes at 1280 × 720 and 48 fps with two-pass H.264 and 144 kb/s stereo AAC. The shorter film can spend more bits on fine threads.

| Film | Duration | Video rate | Export size |
| --- | --- | --- | --- |
| Photo Editor | 20 s | 1,810 kb/s | 4,890,570 bytes |
| Textile Designer | 18 s | 2,020 kb/s | 4,888,450 bytes |

Run these checks on the bundled Photo Editor film from the skill directory. Use a fresh output name for the frame sheet.

```sh
ffprobe -v error -show_entries format=duration,size:stream=codec_name,width,height,r_frame_rate,channels assets/amber.mp4
ffmpeg -hide_banner -nostats -i assets/amber.mp4 -vf 'blackdetect=d=0.06:pix_th=0.07:pic_th=0.999' -af ebur128=peak=true -f null -
ffmpeg -n -v error -i assets/amber.mp4 -vf 'select=between(t\,16.5\,17),scale=256:144,tile=5x5' -frames:v 1 join.png
```

The first cut went dark for about 0.10 s before the title. The revised cut keeps the light on the paper through the handoff. The detector flags nearly black frames at these thresholds. It misses dark margins around a bright object and flashes shorter than the chosen duration. Step through the join as well.

At 11.5 s, look down the left edge. A sliver of a numeric field survived the first crop. A tighter crop removed it but left two dark strips. Extend the paper around the captured image. Pull back slightly to keep both labels in frame and match the print size at the shutter. Inspect the small export for that kind of stray detail, banding in shadows and shimmer on fine lettering. Listen for the shutter at 2.6 s and for the end of the last word.

The score comes from [ACE Music V1 Flash](music.md#audition-two-scores-against-one-edit). Irodori synthesized the Japanese voice. The shutter and clicks are sound design.
