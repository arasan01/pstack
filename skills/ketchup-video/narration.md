# Render a Japanese recap

Use Python 3.10 or newer, FFmpeg with libx264 and AAC, and [irodori-cpu](https://github.com/nyosegawa/irodori-cpu) with the Q8 v5-Small-MF model. Run setup separately from a read-only recap.

The bundled [voice file](voices/gentle.voice.gguf) comes from synthetic speech generated with Irodori-TTS v5-Small (seed 73, 16 steps). It gives each recap the same soft, clear adult female voice. Only the MF model is needed for rendering.

## Set up once

On macOS or Linux, run the helper in the host shell. On Windows, run setup and rendering inside the same [WSL 2 distribution](https://learn.microsoft.com/windows/wsl/basic-commands). Stack itself can stay on Windows. The pinned runtime uses POSIX APIs and has no native Windows build here. Use a separate build for each OS.

On Ubuntu 24.04, including Ubuntu under WSL, the packages are `build-essential cmake git curl ca-certificates python3 ffmpeg`. Use Linux paths for the skill and recap directories. Keep the model in the Linux filesystem when possible.

For a Stack source checkout, run these commands at the repository root with Git, CMake 3.20+, a C++17 compiler and curl. The model takes about 1.65 GB. Keep the build and weights out of the plugin package.

```sh
git clone https://github.com/nyosegawa/irodori-cpu.git .remember/irodori
cd .remember/irodori
git checkout --detach 9f0f6315d8a3486fa1b2ed64f942e32ac835c950
cmake -S . -B build
cmake --build build --target irodori-cpu -j 6
SPEECH_MODEL_DIR="$PWD/models" build/irodori-cpu pull irodori-tts-v5-mf
```

The checkout helper finds this build automatically. Linux x86-64 users can also use the [upstream release](https://github.com/nyosegawa/irodori-cpu/releases) on PATH with glibc 2.34 or later. For an installed skill, put the build directory on PATH and set `SPEECH_MODEL_DIR` to the absolute models directory in the rendering process. For a PATH installation, export `SPEECH_MODEL_DIR` before running `irodori-cpu pull irodori-tts-v5-mf` during setup. Keep that variable set when rendering. Use a directory with a single v5-Small-MF Q8 revision. The helper only opens local weights. Never write to a plugin cache.

## Write for speech

Write one short spoken sentence per scene. Lead with the outcome and explain why it matters. Keep the same facts, uncertainty and numbers as the subtitle. Spell out ambiguous readings and abbreviations for speech. Leave commands and paths on screen. Use the bundled soft, clear adult female voice throughout. Write as if telling one person what changed. Use everyday verbs and put commas only where a speaker would pause. For example, “声に合わせて、画面も切り替わります。” Listen across cuts for rushed words or long gaps. Rephrase awkward lines before changing the speaking rate.

## Render in the fresh recap directory

Save equally sized landscape slides with even dimensions and burned-in subtitles as `1.png`, `2.png`, and so on. Write the spoken lines in order to UTF-8 `script.txt`, one per line. Resolve [narrate.py](scripts/narrate.py) relative to this guide. For two slides requiring 4.6 and 3.8 seconds of reading time, run

```sh
python3 "$skill_dir/scripts/narrate.py" 4.6 3.8
```

From Windows PowerShell, if the slides and script are in the current local directory and the skill is on a Windows drive, use the default WSL 2 distribution. Set `$skillDir` to the Windows skill directory. For a Windows checkout, build irodori-cpu inside WSL at the matching checkout path or use the Linux binary on the WSL PATH.

```powershell
$helper = wsl.exe --exec wslpath -a -u (Join-Path $skillDir 'scripts/narrate.py')
if ($LASTEXITCODE -ne 0) { throw 'Cannot resolve the skill path in WSL' }
wsl.exe --exec python3 "$helper" 4.6 3.8
```

The helper writes `recap.mp4` and prints each hold. The helper plays the cached voice at 1.12× speed without raising its pitch. Each clip starts 80 ms after the slide appears in full and ends at least 200 ms before it fades. Reading time still sets the minimum hold. Keep `speech-gentle-v2/` for visual revisions. Move the old MP4 aside before rerendering. Start fresh if the script changes.

For reduced motion, use the helper’s still-background MP4 directly. For the default moving backdrop, use it as a timing reference. Render the same foreground at 25 fps in `motion.mp4` with the printed holds and a continuous background. Allow three frames on each side of each cut for the foreground fades. Check that both videos have the same frame count, then copy the reference audio onto the moving video.

```sh
ffmpeg -n -i motion.mp4 -i recap.mp4 -map 0:v:0 -map 1:a:0 -c copy -movflags +faststart final.mp4
```

Decode the final MP4. Check each spoken line against its slide, including names and numbers. Listen for abrupt cuts and changes in voice or volume. If listening is unavailable, check transcription and audio timing and disclose the listening gap.
