import { expect, it } from "bun:test";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

for (const name of ["watch-pr", "ship-pr"]) {
  it(`${name} --help works on a cold install`, () => {
    const root = mkdtempSync(join(tmpdir(), "arasan01-mode-first-launch-"));
    try {
      const cwd = join(root, "project");
      mkdirSync(cwd);
      // Model a plugin with an ancestor node_modules but no local commander.
      mkdirSync(join(root, "node_modules"));
      const scripts = join(root, "scripts");
      const wrappers = join(scripts, "watch-pr");
      cpSync(import.meta.dir, wrappers, {
        recursive: true,
        filter: (path) => !path.endsWith(".test.ts"),
      });
      for (const file of ["bootstrap.ts", "package.json", "bun.lock"]) {
        cpSync(join(dirname(import.meta.dir), file), join(scripts, file));
      }
      const result = spawnSync(
        process.execPath,
        [join(wrappers, name), "--help"],
        { cwd, encoding: "utf8", timeout: 10_000 }
      );
      expect(result.status, result.stderr || result.error?.message).toBe(0);
      expect(result.stdout).toContain(`Usage: ${name}`);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 12_000);
}
