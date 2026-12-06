import { expect, test } from "bun:test";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const tool = fileURLToPath(new URL("../skills/interface-design-workflow-design/scripts/create-review.mjs", import.meta.url));
const capture = new URL("../skills/human-interface-design/assets/worked-examples/warehouse-picking-mobile.png", import.meta.url);

async function withPreview(run) {
  const root = await mkdtemp(join(tmpdir(), "studio-review-"));
  try {
    const folder = join(root, "preview");
    const specification = join(root, "DESIGN.md");
    await mkdir(folder);
    const app = join(folder, "draft #1.html");
    const image = join(folder, "capture #1.png");
    const output = join(folder, "review.html");
    const draft = "<title>Working draft</title><input value='400'>";
    await writeFile(specification, "# Visual specification\n");
    await writeFile(app, draft);
    await writeFile(image, await readFile(capture));
    const create = (reference = image) => Bun.spawnSync(["node", tool, root, app, reference, "Picking: bin <A-01-02> & selected item"], { cwd: folder });
    await run({ root, folder, specification, app, image, output, draft, create });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

test("review entry resolves the preview and source image without editing the preview", async () => {
  await withPreview(async ({ app, image, output, draft, create }) => {
    const result = create();
    expect(result.exitCode).toBe(0);
    const urls = {};
    const html = await readFile(output, "utf8");
    new HTMLRewriter()
      .on("iframe", { element: (el) => { urls.preview = el.getAttribute("src"); } })
      .on("figure img", { element: (el) => { urls.image = el.getAttribute("src"); } })
      .transform(html);
    const base = pathToFileURL(output);
    expect(fileURLToPath(new URL(urls.preview, base))).toBe(app);
    expect(fileURLToPath(new URL(urls.image, base))).toBe(image);
    expect(await readFile(app, "utf8")).toBe(draft);
  });
});

test("review creation neither links a reference outside the portable folder nor overwrites an existing review", async () => {
  await withPreview(async ({ root, output, create }) => {
    const outside = join(root, "other.png");
    await writeFile(outside, await readFile(capture));
    expect(create(outside).exitCode).not.toBe(0);
    expect(await Bun.file(output).exists()).toBe(false);
    await writeFile(output, "<title>Existing review</title>");
    const result = create();
    expect(result.exitCode).not.toBe(0);
    expect(result.stderr.toString()).toContain("Review entry already exists:");
    expect(await readFile(output, "utf8")).toBe("<title>Existing review</title>");
  });
});

test("review creation requires a non-empty specification at the target project root", async () => {
  await withPreview(async ({ folder, specification, output, create }) => {
    await rm(specification);
    await writeFile(join(folder, "DESIGN.md"), "# Spec for an unrelated preview\n");
    for (const empty of [false, true]) {
      if (empty) await writeFile(specification, "");
      const result = create();
      expect(result.exitCode).not.toBe(0);
      expect(result.stderr.toString()).toContain(specification);
      expect(await Bun.file(output).exists()).toBe(false);
    }
  });
});
