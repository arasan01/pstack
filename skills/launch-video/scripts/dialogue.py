"""Audition room reduction on a short 48 kHz phone recording."""

import argparse
import re
import subprocess
import wave
from pathlib import Path

import numpy as np

RATE = 48000
WINDOW = 2048
HOP = 384
TAPER = np.sqrt(np.hanning(WINDOW))


def read_take(path):
    with wave.open(str(path), "rb") as source:
        channels = source.getnchannels()
        frames = source.getnframes()
        if source.getframerate() != RATE or source.getsampwidth() != 2 or channels not in (1, 2):
            raise SystemExit("Use 48 kHz, 16-bit PCM WAV with one or two channels.")
        if not 4 * RATE <= frames <= 30 * RATE:
            raise SystemExit("Select 4–30 seconds of continuous dialogue with pauses.")
        pcm = source.readframes(frames)
        if len(pcm) != frames * channels * 2:
            raise SystemExit("Incomplete WAV data.")
    return np.frombuffer(pcm, "<i2").reshape(frames, channels) / 32768


def spectrum(samples):
    padded = np.pad(samples, ((WINDOW, WINDOW), (0, 0)))
    frames = np.lib.stride_tricks.sliding_window_view(padded, WINDOW, axis=0)[::HOP]
    return np.fft.rfft(frames * TAPER).transpose(2, 0, 1).copy()


def reconstruct(bins, length):
    frames = np.fft.irfft(bins.T)
    signal = np.zeros(len(frames) * HOP + WINDOW)
    weight = np.zeros_like(signal)
    for index, frame in enumerate(frames):
        span = slice(index * HOP, index * HOP + WINDOW)
        signal[span] += frame * TAPER
        weight[span] += TAPER ** 2
    take = slice(WINDOW, WINDOW + length)
    return signal[take] / weight[take]


def predict_room(block, channel):
    delay = 3
    taps = 28 // block.shape[2]
    history = np.zeros((*block.shape[:2], taps, block.shape[2]), dtype=block.dtype)
    for index in range(taps):
        lag = delay + index
        history[:, lag:, index] = block[:, :-lag]
    history = history.reshape(*block.shape[:2], -1)
    target = block[:, :, channel:channel + 1]
    direct = target
    for _ in range(4):
        power = np.abs(direct[:, :, 0]) ** 2
        padded = np.pad(power, ((0, 0), (2, 2)), mode="edge")
        power = np.lib.stride_tricks.sliding_window_view(padded, 5, axis=1).mean(axis=-1)
        floor = 0.01 * power.max(axis=1, keepdims=True) + 1e-10
        weighted = history.conj().swapaxes(1, 2) / (power + floor)[:, None, :]
        covariance = weighted @ history
        scale = covariance.diagonal(axis1=1, axis2=2).real.mean(axis=1)
        covariance += np.eye(history.shape[-1]) * (0.004 * scale[:, None, None] + 1e-8)
        coefficients = np.linalg.solve(covariance, weighted @ target)
        room = history @ coefficients
        direct = target - room
    return room[:, :, 0]


def candidates(samples, channel):
    bins = spectrum(samples)
    original = bins[:, :, channel]
    room = np.empty_like(original)
    for start in range(0, len(room), 32):
        section = slice(start, start + 32)
        room[section] = predict_room(bins[section], channel)
    yield "reference", samples[:, channel]
    for name, strength in [("light", 0.5), ("medium", 0.8), ("strong", 1.0)]:
        yield name, reconstruct(original - strength * room, len(samples))


def loudness(signal):
    meter = subprocess.run([
        "ffmpeg", "-hide_banner", "-nostats", "-f", "f32le", "-ar", str(RATE),
        "-ac", "1", "-i", "-", "-af", "ebur128=framelog=verbose", "-f", "null", "-",
    ], input=signal.astype("<f4").tobytes(), stderr=subprocess.PIPE, check=True)
    levels = re.findall(rb"I:\s*(-?[\d.]+) LUFS", meter.stderr)
    if not levels or float(levels[-1]) <= -70:
        raise SystemExit("No measurable speech level. Check the take and selected channel.")
    return float(levels[-1])


def audition(samples, channel, output):
    if channel >= samples.shape[1]:
        raise SystemExit("Mono input has no right channel.")
    tracks = {name: signal * 10 ** ((-23 - loudness(signal)) / 20)
              for name, signal in candidates(samples, channel)}
    peak = max(np.abs(track).max() for track in tracks.values())
    gain = min(1, 0.88 / peak)
    output.mkdir()
    for name, track in tracks.items():
        path = output / f"{name}.wav"
        with path.open("xb") as file, wave.open(file, "wb") as dest:
            dest.setparams((1, 2, RATE, len(track), "NONE", ""))
            dest.writeframes(np.rint(track * gain * 32767).astype("<i2").tobytes())
        print(path)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("take", type=Path)
    parser.add_argument("output", type=Path, help="New directory for four level-matched WAVs")
    parser.add_argument("--channel", choices=["left", "right"], default="left",
                        help="Reference microphone for a stereo recording")
    args = parser.parse_args()
    if args.output.exists():
        parser.error("Choose a new output directory.")
    audition(read_take(args.take), int(args.channel == "right"), args.output)
