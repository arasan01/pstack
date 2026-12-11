import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { agentSkills, markdownFiles, markdownTargets } from "../tools/validate-package.mjs";

const skillsDir = fileURLToPath(new URL("../skills", import.meta.url));
const names = new Set(agentSkills(skillsDir).map((s) => s.name));

const EXTERNAL_SKILLS = new Set(["imozuru", "yomiyasu"]);

// Runtime built-ins and explanatory mentions of Cursor commands.
const BUILT_IN_SLASH = new Set([
  "loop",
  "run",
  "verify",
  "command",
  "goal",
  "name",
  "compact",
  "clear",
  "hooks",
  "plugins",
  "fleet",
  "add-dir",
  "resume",
  "review",
  "help",
  "pstack",
]);

function references(text) {
  const found = [];
  for (const m of text.matchAll(/\bthe \*\*([a-z0-9-]+)\*\* skill\b/g)) found.push({ kind: "skill", name: m[1] });
  for (const m of text.matchAll(/\*\*([a-z0-9-]+)\*\* principle skill\b/g)) {
    found.push({ kind: "principle", name: m[1].startsWith("principle-") ? m[1] : `principle-${m[1]}` });
  }
  for (const m of text.matchAll(/\(\*\*(principle-[a-z0-9-]+)\*\*\)/g)) found.push({ kind: "principle", name: m[1] });
  for (const [, name] of text.matchAll(/`\/?skill:([a-z][a-z0-9-]*)(?=[\s`])/g)) {
    if (name !== "name" && !EXTERNAL_SKILLS.has(name)) found.push({ kind: "native skill", name });
  }
  for (const m of text.matchAll(/`\/([a-z][a-z0-9-]*)`/g)) {
    if (!BUILT_IN_SLASH.has(m[1])) found.push({ kind: "slash", name: m[1] });
  }
  return found;
}

describe("prose skill references", () => {
  test("skill entry points stay below the observed Codex output cutoff with room for tool metadata", () => {
    const oversized = agentSkills(skillsDir)
      .filter(skill => readFileSync(skill.filePath).byteLength > 9000)
      .map(skill => skill.name);
    expect(oversized).toEqual([]);
  });
  test("every named skill, principle, and slash command is a skill directory", () => {
    const dangling = [];
    for (const file of [...markdownFiles(skillsDir), join(skillsDir, "../docs/reference.md"), join(skillsDir, "../README.md")]) {
      for (const ref of references(readFileSync(file, "utf8"))) {
        if (!names.has(ref.name)) dangling.push(`${relative(skillsDir, file)}: ${ref.kind} ${ref.name}`);
      }
    }
    expect(dangling).toEqual([]);
  });
});

test("Studio launcher entries and Markdown links resolve to local apps with visual specifications", async () => {
  const designbook = join(skillsDir, "human-interface-design", "designbook");
  const examples = join(designbook, "examples");
  const index = readFileSync(join(designbook, "design-md.md"), "utf8");
  const apps = new Set();
  const launcher = pathToFileURL(join(examples, "index.html"));
  const studio = await Bun.file(launcher).text();
  new HTMLRewriter()
    .on("#directory a.entry", {
      element(element) {
        const route = element.getAttribute("href");
        const path = element.getAttribute("data-entry");
        expect(route).toMatch(/^#app=[a-z-]+$/);
        const id = route.slice("#app=".length);
        expect(apps.has(id)).toBe(false);
        expect(path).toMatch(new RegExp(`^${id}/(?:[a-z-]+/)*index\\.html$`));
        expect(existsSync(join(examples, path))).toBe(true);
        apps.add(id);
      },
    })
    .transform(studio);
  expect(apps.size).toBeGreaterThan(0);

  const specs = [...new Set([...index.matchAll(/\]\((examples\/[\w-]+\/DESIGN\.md)\)/g)].map((match) => match[1]))];
  const expected = [...apps, "mobile-shell"].map((id) => `examples/${id}/DESIGN.md`);
  expect(specs.sort()).toEqual(expected.sort());
  expect(specs.filter((path) => !existsSync(join(designbook, path)))).toEqual([]);

  const repo = fileURLToPath(new URL("../", import.meta.url));
  const broken = [];
  for (const file of markdownFiles(repo)) {
    const base = pathToFileURL(file);
    for (const target of markdownTargets(readFileSync(file, "utf8"))) {
      if (!/#app=[a-z-]+$/.test(target)) continue;
      const url = new URL(target, base);
      if (url.protocol !== "file:" || url.host !== launcher.host || url.pathname !== launcher.pathname) continue;
      if (!apps.has(url.hash.slice("#app=".length))) broken.push(`${relative(repo, file)} -> ${target}`);
    }
  }
  expect(broken).toEqual([]);
});
