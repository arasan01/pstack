"""Run in a fresh recap directory. Each line of script.txt belongs to one slide."""

import argparse
import math
import os
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory
import wave


def synthesize(lines, directory):
    skill = Path(__file__).resolve().parent.parent
    local = skill.parent.parent / ".remember/irodori"
    binary = local / "build/irodori-cpu"
    if not binary.is_file():
        binary = "irodori-cpu"

    models = Path(os.environ.get("SPEECH_MODEL_DIR", local / "models"))
    weights = list(models.glob("sakasegawa--Irodori-TTS-v5-Small-MF-GGUF/*/Irodori-TTS-1.3B-MF-v5-Q8_0.gguf"))
    if len(weights) != 1 or not weights[0].is_file():
        raise SystemExit("Expected one local v5-Small-MF Q8 model. Check SPEECH_MODEL_DIR and narration.md.")

    voice = skill / "voices/gentle.voice.gguf"
    for i, line in enumerate(lines, 1):
        clip = directory / f"{i}.wav"
        run([binary, "say", weights[0].absolute(), "--seed", "42",
             "--voice", voice,
             "--instructions", "親しい人に話しかけるように、柔らかく自然な口調で話す。",
             "--text", line, "-o", clip], check=True)


def render(holds, directory, work):
    lead_frames, tail_frames = 2, 5
    command = ["ffmpeg", "-nostdin", "-n", "-v", "error"]
    filters = []
    streams = []
    for i, minimum in enumerate(holds):
        clip = work / f"{i+1}.wav"
        run(["ffmpeg", "-nostdin", "-v", "error", "-i", directory / clip.name,
             "-af", "atempo=1.12", clip], check=True)
        with wave.open(str(clip)) as wav:
            seconds = wav.getnframes() / wav.getframerate()
        hold = max(math.ceil(minimum * 25), math.ceil(seconds * 25) + lead_frames + tail_frames)
        intro = 3 if i else 0
        outro = 3 if i + 1 < len(holds) else 0
        duration = (intro + hold + outro) / 25
        print(f"Slide {i+1}: {seconds:.2f}s speech, {hold/25:.2f}s hold, {duration}s total")
        command.extend(["-loop", "1", "-framerate", "25", "-t", str(duration),
                        "-i", f"{i+1}.png", "-i", clip])
        video = f"[{2*i}:v]format=yuv420p"
        if intro:
            video += f",fade=in:n={intro}"
        if outro:
            video += f",fade=out:s={intro+hold}:n={outro}"
        filters.append(video + f"[v{i}]")
        filters.append(f"[{2*i+1}:a]adelay={(intro+lead_frames)*40}:all=1,apad=whole_dur={duration},"
                       f"loudnorm=I=-18:TP=-2:LRA=7,aresample=48000,asetpts=N/SR/TB[a{i}]")
        streams.append(f"[v{i}][a{i}]")
    filters.append("".join(streams) + f"concat=n={len(holds)}:v=1:a=1[v][a]")
    run(command + ["-filter_complex", ";".join(filters), "-map", "[v]", "-map", "[a]",
                   "-c:v", "libx264", "-c:a", "aac", "-b:a", "128k",
                   "-movflags", "+faststart", "recap.mp4"], check=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("holds", nargs="+", type=float, help="minimum reading seconds per slide")
    args = parser.parse_args()
    script = Path("script.txt").read_text(encoding="utf-8-sig")
    lines = script.splitlines()
    if not 1 <= len(lines) <= 10 or any(not line.strip() for line in lines):
        parser.error("Write one nonempty sentence per slide (1 to 10 slides).")
    if len(lines) != len(args.holds) or any(not math.isfinite(t) or t <= 0 for t in args.holds):
        parser.error("Supply one positive reading time per line.")
    for i in range(1, len(lines) + 1):
        if not Path(f"{i}.png").is_file():
            parser.error(f"Missing slide {i}.png")
    if Path("recap.mp4").exists():
        parser.error("Move the previous recap.mp4 before rendering again.")

    directory = Path("speech-gentle-v2")
    if directory.exists():
        if (directory / "script.txt").read_text(encoding="utf-8") != script:
            parser.error("Script changed. Move the old speech-gentle-v2 directory before regenerating.")
    else:
        with TemporaryDirectory(dir=".") as temp:
            work = Path(temp)
            synthesize(lines, work)
            (work / "script.txt").write_text(script, encoding="utf-8")
            work.rename(directory)
    with TemporaryDirectory(dir=".") as temp:
        render(args.holds, directory, Path(temp))


if __name__ == "__main__":
    main()
