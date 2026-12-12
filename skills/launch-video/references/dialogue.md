# Clean up recorded speech

Work on the original mic or camera track before adding music. Keep the take, processed voice, effects and score separate. If you only have a finished mix, ask for the isolated track before attempting room reduction. The same processing can damage music and product sounds.

## Find what masks the words

Listen to the same short line on headphones and a phone. Include a pause, a quiet ending and a sharp consonant. In stereo, audition each side and the mono sum. If combining the channels dulls the consonants, use the clearer side as the reference.

| What you hear | First move | Back off when |
| --- | --- | --- |
| Vowels linger into the next word | Compare the room reduction passes below | Breaths pulse or the voice turns metallic |
| A low, boxy note follows the voice | Find the offending band and try a shallow cut | The speaker loses warmth |
| A sleeve brushes the phone | Reduce just the affected time and frequency range. Use room tone for gaps. | A consonant disappears with the noise |
| Words disappear only under the score | Lower the music before the line and restore it after the last syllable | Changes in music level draw attention to themselves |

For a clipped or masked word, try another take or request a pickup. Never replace the speaker’s words or voice to disguise a recording problem.

## Compare room reduction at the same loudness

For a short, stationary take, try [dialogue.py](../scripts/dialogue.py) locally with Python 3.10+, NumPy 1.24+ and FFmpeg with the ebur128 filter. Run from the skill directory with fresh paths. Select one mic track or a stereo pair of the same scene. Keep pauses and handles. For separate speakers on split channels, extract each mic to its own mono file first.

```sh
ffprobe -v error -show_entries stream=index,codec_type,start_time,channels,sample_rate take.mp4
ffmpeg -n -v error -i take.mp4 -map 0:a:0 -t 15 -ar 48000 -c:a pcm_s16le take.wav
python3 scripts/dialogue.py take.wav audition
```

The example takes the first 15 seconds from the first audio stream. Change the selection to fit the take. Note the source in-point and audio start offset before extracting. WAV files alone lose the relationship to camera timecode.

The script accepts 4–30 seconds of mono or stereo 48 kHz, 16-bit PCM. It estimates late reflections from earlier samples using weighted prediction error. Stereo uses both microphones to predict reflections in the left channel. Add `--channel right` to use the right mic as the reference. For a longer performance, use an excerpt to audition settings and process the continuous track in the project editor.

Compare `reference.wav`, `light.wav`, `medium.wav` and `strong.wav`. Each mono file keeps the input sample count. The script matches integrated loudness and leaves shared peak headroom. Choose the lightest pass that clears the words, including the reference if it sounds best. Keep these listening levels separate from the delivery mix.

## Finish the selected take

In the Textile Designer edit, the low mids built up near 250 Hz. A modest cut there helped. More aggressive processing hardened the ends of words. Try this starting point only for a similar recording, then match levels again before judging it.

```sh
ffmpeg -n -v error -i audition/medium.wav -af "highpass=f=78,equalizer=f=250:t=q:w=1.6:g=-3,equalizer=f=3100:t=q:w=0.9:g=2" -c:a pcm_f32le tone.wav
```

Automate individual phrases before compressing the whole voice. Check sibilants after any presence boost. Compare the same words before and after with music muted. Then [mix the score](music.md#fit-and-verify) and check again in mono.

## Verify the delivered file

Match each edited line to its source range. Align a sharp transient near the start and check again at the end. One filter chain in the phone test added 1,200 samples at 48 kHz (25 ms). Measure the current chain before applying any correction. A growing offset points to drift. A change at one cut calls for checking that edit.

For an audio-only revision, rebuild the full mix from the stems. With an aligned full-length mix and a single video track, copy the picture and any existing MP4 subtitles into a fresh file.

```sh
ffmpeg -n -v error -i previous.mp4 -i mix.wav -map 0:v:0 -map 1:a:0 -map '0:s?' -c:v copy -c:s copy -c:a aac -b:a 160k -movflags +faststart revised.mp4
ffmpeg -hide_banner -nostats -i revised.mp4 -af ebur128=peak=true:framelog=verbose -f null -
```

Check duration, decoded peaks, subtitle timing, lip sync on every return and the final file size. Give the user a short, level-matched comparison in a stated order. Keep private takes and comparisons out of shared examples.
