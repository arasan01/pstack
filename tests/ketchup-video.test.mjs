import { expect, test } from "bun:test";
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const helper = fileURLToPath(new URL("../skills/ketchup-video/scripts/narrate.py", import.meta.url));

test("the Japanese narrator ships with the skill", () => {
  const voice = readFileSync(new URL("../skills/ketchup-video/voices/gentle.voice.gguf", import.meta.url));
  expect(voice.subarray(0, 4).toString()).toBe("GGUF");
  expect(voice.includes("irodori-tts-voice")).toBe(true);
});

test.skipIf(!Bun.which("python3"))("missing weights stop the recap before synthesis", () => {
  const cwd = mkdtempSync(join(tmpdir(), "ketchup-video-"));
  try {
    writeFileSync(join(cwd, "script.txt"), "始めます。");
    writeFileSync(join(cwd, "1.png"), "");
    const isolated = join(cwd, "narrate.py");
    writeFileSync(isolated, readFileSync(helper));
    const result = spawnSync(Bun.which("python3"), [isolated, "3"], {
      cwd,
      env: { ...process.env, PATH: cwd, SPEECH_MODEL_DIR: cwd },
      encoding: "utf8",
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Expected one local v5-Small-MF Q8 model");
  } finally {
    rmSync(cwd, { recursive: true });
  }
});

test.skipIf(!Bun.which("ffmpeg") || !Bun.which("python3"))(
  "narration stays inside each hold even when speech outlasts the reading time",
  () => {
    const cwd = mkdtempSync(join(tmpdir(), "ketchup-video-"));
    const ffmpeg = (...args) => execFileSync("ffmpeg", ["-v", "error", ...args], { cwd });
    try {
      mkdirSync(join(cwd, "speech-gentle-v2"));
      for (const dir of [".", "speech-gentle-v2"]) {
        writeFileSync(join(cwd, dir, "script.txt"), "始めます。\n終わります。\n");
      }
      for (const i of [1, 2]) {
        ffmpeg("-f", "lavfi", "-i", "color=white:s=160x90", "-frames:v", "1", i + ".png");
        ffmpeg("-f", "lavfi", "-i", "sine=sample_rate=48000:duration=3.2", "speech-gentle-v2/" + i + ".wav");
      }
      execFileSync("python3", [helper, "4.6", "1"], { cwd });
      const pcm = ffmpeg("-i", "recap.mp4", "-ar", "8000", "-ac", "1", "-f", "s16le", "-");
      const samples = new Int16Array(pcm.buffer, pcm.byteOffset, pcm.length / 2);
      const audible = sample => Math.abs(sample) > 300;
      const secondHoldStart = 4.6 + 2 * 0.12;
      for (const start of [0, secondHoldStart]) {
        const clip = samples.subarray(start * 8000, (start + 3.16) * 8000);
        expect(clip.findIndex(audible) / 8000).toBeCloseTo(0.08, 2);
        expect(clip.findLastIndex(audible) / 8000).toBeCloseTo(2.94, 1);
      }
      expect(samples.length / 8000).toBeCloseTo(8.00, 1);
    } finally {
      rmSync(cwd, { recursive: true });
    }
  },
);
