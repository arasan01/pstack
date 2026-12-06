import { expect, test } from "bun:test";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const skill = new URL("../skills/human-interface-design/", import.meta.url);
const initializer = fileURLToPath(new URL("scripts/init-design.mjs", skill));

async function inProject(run) {
  const root = await mkdtemp(join(tmpdir(), "design-baseline-"));
  try {
    const project = join(root, "Working app");
    await mkdir(project);
    const install = (baseline, target = project) => Bun.spawnSync(["node", initializer, baseline, target], { cwd: root });
    await run({ root, project, install, file: join(project, "DESIGN.md") });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

test.each(["pearl", "cue-dark", "daylight-field", "quiet-paper"])("%s installs its complete specification in the target project", async (id) => {
  await inProject(async ({ root, file, install }) => {
    const result = install(id, "Working app");
    expect(result.exitCode).toBe(0);
    expect(await readFile(file)).toEqual(await readFile(new URL(`designbook/baselines/${id}/DESIGN.md`, skill)));
    expect(await Bun.file(join(root, "DESIGN.md")).exists()).toBe(false);
  });
});

test("initialization leaves existing design decisions in place", async () => {
  await inProject(async ({ file, install }) => {
    const approved = "# Approved design\n\nShow pending edits beside the saved version.\n";
    await writeFile(file, approved);
    expect(install("quiet-paper").exitCode).toBe(0);
    expect(await readFile(file, "utf8")).toBe(approved);
  });
});

test("an unknown or escaping baseline does not leave a project specification", async () => {
  await inProject(async ({ file, install }) => {
    for (const id of ["not-a-baseline", "../examples/monitor-mix", "%2e%2e"]) {
      expect(install(id).exitCode).not.toBe(0);
      expect(await Bun.file(file).exists()).toBe(false);
    }
  });
});
