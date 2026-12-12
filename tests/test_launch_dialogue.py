import subprocess
import sys
import tempfile
import unittest
import wave
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "skills/launch-video/scripts"))
import dialogue


class DialogueTest(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.source = self.root / "take.wav"
        self.output = self.root / "passes"

    def record(self, samples):
        with wave.open(str(self.source), "wb") as stream:
            stream.setparams((samples.shape[1], 2, dialogue.RATE, 0, "NONE", ""))
            stream.writeframes(np.rint(samples * 32767).astype("<i2").tobytes())

    def check_echo(self, stereo):
        rate = dialogue.RATE
        direct = np.zeros(5 * rate + 789)
        random = np.random.default_rng(47)
        for start in range(rate // 4, 5 * rate, rate // 2):
            burst = random.normal(0, 0.097, rate // 6)
            direct[start:start + len(burst)] = burst * np.hanning(len(burst)) ** 0.25
        wet = direct + 0.5 * np.roll(direct, 3840) + 0.29 * np.roll(direct, 5760)
        channels = [wet]
        if stereo:
            channels.insert(0, np.roll(direct, 2) + 0.39 * np.roll(direct, 3072))
        self.record(np.column_stack(channels))
        dialogue.audition(dialogue.read_take(self.source), len(channels) - 1, self.output)
        levels = []
        tails = []
        for name in ("reference", "light", "medium", "strong"):
            take = dialogue.read_take(self.output / f"{name}.wav")
            self.assertEqual(take.shape, (len(direct), 1))
            voice = take[:, 0]
            levels.append(dialogue.loudness(voice))
            tails.append(np.std(voice[direct == 0]) / np.std(voice[direct != 0]))
            correlation = np.fft.rfft(voice) * np.fft.rfft(direct).conj()
            self.assertEqual(np.fft.irfft(correlation, n=len(direct)).argmax(), 0)
        self.assertLess(max(levels) - min(levels), 0.5)
        self.assertLess(tails[2], tails[0] * 0.8)

    def test_mono(self):
        self.check_echo(False)

    def test_stereo_right_reference(self):
        self.check_echo(True)

    def test_rejects_silence_and_protects_existing_work(self):
        self.record(np.zeros((4 * dialogue.RATE, 1)))
        command = [sys.executable, dialogue.__file__, str(self.source), str(self.output)]
        silent = subprocess.run(command, capture_output=True, text=True)
        self.assertNotEqual(silent.returncode, 0)
        self.assertIn("No measurable", silent.stderr)
        self.assertFalse(self.output.exists())
        self.output.mkdir()
        existing = self.output / "reference.wav"
        existing.write_bytes(b"keep")
        repeat = subprocess.run(command, capture_output=True, text=True)
        self.assertNotEqual(repeat.returncode, 0)
        self.assertIn("new output directory", repeat.stderr)
        self.assertEqual(existing.read_bytes(), b"keep")


if __name__ == "__main__":
    unittest.main()
