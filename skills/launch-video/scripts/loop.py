"""Render the fictional Loopmark storyboard with a test riff or a prepared 10-second cue."""

import argparse
import subprocess
import wave
from array import array
from functools import lru_cache
from math import exp, sin, tau
from pathlib import Path
from tempfile import TemporaryDirectory

from PIL import Image, ImageDraw, ImageFont

FPS = 24
RATE = 48000
BAR = 2.5
ORDER = (0, 1, 1, 1, 2, 3)
INK = "#161927"
PAPER = "#fcf6e8"
ORANGE = "#ff6037"
LEFT, RIGHT = 100, 1180


def test_riff():
    notes = (0, 7, 12, 14, 12, 7, 4, 7, 16, 14, 12, 7, 9, 7, 4, 0,
             2, 9, 14, 16, 19, 16, 14, 9, 7, 4, 2, -5, 0, 7, 12, 0)
    samples = array("h")
    length = int(RATE * BAR / 8)
    for index, note in enumerate(notes):
        frequency = 196 * 2 ** (note / 12)
        level = (18000, 9000, 13000, 11000)[index % 4]
        for i in range(length):
            t = i / RATE
            phase = tau * frequency * t
            tone = sin(phase) + 0.28 * sin(2 * phase) + 0.12 * sin(5 * phase)
            envelope = min(1, t * 120, (length - i) / RATE * 100) * exp(-11 * t)
            value = round(level * tone * envelope)
            samples.extend((value, value))
    return samples.tobytes()


def read_bars(source):
    pcm = test_riff() if source is None else subprocess.check_output([
        "ffmpeg", "-v", "error", "-i", str(source), "-t", "10",
        "-ac", "2", "-ar", str(RATE), "-f", "s16le", "-",
    ])
    size = int(BAR * RATE) * 4
    if len(pcm) < size * 4:
        raise SystemExit("Provide at least 10 seconds of audio starting on a downbeat.")
    return [pcm[i * size:(i + 1) * size] for i in range(4)]


def waveform(bars):
    samples = array("h", b"".join(bars))
    width = (RIGHT - LEFT) // 10
    peaks = [max(map(abs, samples[i * len(samples) // width:(i + 1) * len(samples) // width]))
             for i in range(width)]
    maximum = max(peaks)
    if not maximum:
        raise SystemExit("The cue is silent.")
    return [max(3, round(86 * peak / maximum)) for peak in peaks]


@lru_cache
def font(size):
    return ImageFont.load_default(size=size)


def frame(t, peaks):
    bar = int(t / BAR)
    playing = ORDER[bar] + t / BAR - bar
    end = bar == 5
    image = Image.new("RGB", (1280, 720), ORANGE if end else PAPER)
    draw = ImageDraw.Draw(image)

    def label(x, y, value, size, color=INK, anchor="lm"):
        draw.text((x, y), value, font=font(size), fill=color, anchor=anchor)

    label(LEFT, 69, "LOOPMARK    /    2.0", 26)
    label(RIGHT, 69, "CONCEPT", 24, anchor="rm")
    draw.line((LEFT, 109, RIGHT, 109), fill=INK, width=2)
    if end:
        label(640, 315, "Loopmark", 148, anchor="mm")
        label(640, 475, "Open a track and select a bar.", 44, anchor="mm")
        return image

    titles = ("Missed that riff?", "Loop one bar.", "Hear it again.", "One more time.", "Keep playing.")
    label(LEFT, 208, titles[bar], 88)
    selected = 1 <= bar <= 3
    if selected:
        progress = min(1, (t - BAR) / 0.5)
        edge = 370 + round(270 * (1 - (1 - progress) ** 3))
        draw.rectangle((370, 316, edge, 550), fill=ORANGE)
        draw.polygon([(370, 316), (388, 316), (370, 334)], fill=INK)
        draw.polygon([(edge, 550), (edge - 18, 550), (edge, 532)], fill=INK)

    for i, height in enumerate(peaks):
        x = LEFT + 5 + i * 10
        color = "#bcb9b4" if selected and not 370 <= x < 640 else INK
        draw.rounded_rectangle((x - 3, 433 - height, x + 3, 433 + height), 3, fill=color)
    for i in range(4):
        label(LEFT + i * 270, 590, f"0{i + 1}", 26)
    head = LEFT + round(270 * playing)
    draw.line((head, 302, head, 559), fill=INK, width=4)
    draw.ellipse((head - 10, 289, head + 10, 309), fill=INK)
    label(LEFT, 652, f"BAR 02    /    PASS {bar} OF 3" if selected else "FULL TRACK", 29)
    return image


def render(source, output):
    bars = read_bars(source)
    peaks = waveform(bars)
    with TemporaryDirectory() as tmp:
        cue = Path(tmp) / "loop.wav"
        with wave.open(str(cue), "wb") as track:
            track.setparams((2, 2, RATE, 0, "NONE", ""))
            track.writeframes(b"".join(bars[i] for i in ORDER))
        command = [
            "ffmpeg", "-v", "error", "-n", "-f", "rawvideo", "-pix_fmt", "rgb24",
            "-s", "1280x720", "-r", str(FPS), "-i", "-", "-i", str(cue),
            "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "17",
            "-af", "afade=t=out:st=14.6:d=0.4", "-c:a", "aac", "-b:a", "192k",
            "-movflags", "+faststart", str(output),
        ]
        with subprocess.Popen(command, stdin=subprocess.PIPE) as encoder:
            for index in range(round(len(ORDER) * BAR * FPS)):
                encoder.stdin.write(frame(index / FPS, peaks).tobytes())
        if encoder.returncode:
            raise SystemExit(encoder.returncode)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, help="Four bars at 96 BPM in 4/4")
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    if args.output.exists():
        parser.error("Choose a new output path.")
    render(args.source.resolve() if args.source else None, args.output.resolve())
