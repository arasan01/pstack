import { expect, test } from "bun:test";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const tool = fileURLToPath(new URL("../skills/interface-design-workflow-review-preview/scripts/create-review.mjs", import.meta.url));
const capture = new URL("../skills/human-interface-design/assets/worked-examples/warehouse-picking-mobile.png", import.meta.url);
const chosenPng = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGOIqlgAAAKiAXPX/2NkAAAAAElFTkSuQmCC", "base64");
const rejectedPng = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGPQCMgDAAGKAOdV07rDAAAAAElFTkSuQmCC", "base64");
const widerPng = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAIAAAB7QOjdAAAADUlEQVR4nGPQCMgDIgAFxQHNaJE6EQAAAABJRU5ErkJggg==", "base64");

async function withPreview(run) {
  const root = await mkdtemp(join(tmpdir(), "studio-review-"));
  try {
    const folder = join(root, "preview");
    const specification = join(root, "DESIGN.md");
    await mkdir(folder);
    const app = join(folder, "draft #1.html");
    const image = join(folder, "capture #1.png");
    const chosen = join(folder, "choice #1.png");
    const rejected = join(folder, "choice #2.png");
    const evidence = join(folder, "visual-review.json");
    const output = join(folder, "review.html");
    const draft = "<title>Working draft</title><input value='400'>";
    await writeFile(specification, "# Visual specification\n");
    await writeFile(app, draft);
    await writeFile(image, await readFile(capture));
    await writeFile(chosen, chosenPng);
    await writeFile(rejected, rejectedPng);
    const report = {
      task: "Identify a bin before posting its pick",
      state: "A-01-02 selected on the handheld",
      reference: "Picking: bin <A-01-02> & selected item",
      referenceStudy: {
        entry: "Warehouse Picking / Pick",
        action: "Select A-01-02 after A-01-01.",
        observed: "The selected bin changes. The pick quantity is unchanged.",
        source: "pick-face: the selection handler sets the active bin without posting the pick.",
      },
      referenceCheck: "Both the bin and its quantity are visible before posting.",
      chosen: { image: "choice #1.png", observation: "The quantity is aligned with the bin." },
      rejected: { image: "choice #2.png", observation: "Picking details displace the next bin." },
      blockers: [],
    };
    const save = () => writeFile(evidence, JSON.stringify(report));
    await save();
    const create = (reference = image) => Bun.spawnSync(["node", tool, root, app, reference, evidence], { cwd: folder });
    await run({ root, folder, specification, app, image, chosen, rejected, evidence, output, draft, report, save, create });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

test("review entry resolves the preview and source image without editing the preview", async () => {
  await withPreview(async ({ app, image, chosen, rejected, output, draft, create }) => {
    const result = create();
    expect(result.exitCode).toBe(0);
    const urls = {};
    const html = await readFile(output, "utf8");
    new HTMLRewriter()
      .on("iframe", { element: (el) => { urls.preview = el.getAttribute("src"); } })
      .on("#reference img", { element: (el) => { urls.image = el.getAttribute("src"); } })
      .on("#comparison img", { element: (el) => { (urls.layouts ??= []).push(el.getAttribute("src")); } })
      .transform(html);
    const base = pathToFileURL(output);
    expect(fileURLToPath(new URL(urls.preview, base))).toBe(app);
    expect(fileURLToPath(new URL(urls.image, base))).toBe(image);
    expect(urls.layouts.map((url) => fileURLToPath(new URL(url, base)))).toEqual([chosen, rejected]);
    expect(html).toContain("The selected bin changes. The pick quantity is unchanged.");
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

test("missing visual evidence cannot produce an approval entry", async () => {
  await withPreview(async ({ evidence, rejected, report, save, output, create }) => {
    await rm(evidence);
    expect(create().exitCode).not.toBe(0);
    expect(await Bun.file(output).exists()).toBe(false);

    const note = report.referenceCheck;
    delete report.referenceCheck;
    await save();
    expect(create().stderr.toString()).toContain("how the chosen screen compares with the reference");
    expect(await Bun.file(output).exists()).toBe(false);

    report.referenceCheck = note;
    const source = report.referenceStudy.source;
    delete report.referenceStudy.source;
    await save();
    expect(create().stderr.toString()).toContain("referenceStudy.source");
    expect(await Bun.file(output).exists()).toBe(false);
    report.referenceStudy.source = source;

    await save();
    await rm(rejected);
    expect(create().exitCode).not.toBe(0);
    expect(await Bun.file(output).exists()).toBe(false);
  });
});

test("duplicated and differently sized captures cannot pass as a layout comparison", async () => {
  await withPreview(async ({ rejected, output, create }) => {
    for (const [invalid, message] of [[chosenPng, "images are identical"], [widerPng, "same viewport size"]]) {
      await writeFile(rejected, invalid);
      const result = create();
      expect(result.exitCode).not.toBe(0);
      expect(result.stderr.toString()).toContain(message);
      expect(await Bun.file(output).exists()).toBe(false);
    }
  });
});

test("a visual blocker is visible before the recipient opens the comparison", async () => {
  await withPreview(async ({ report, output, save, create }) => {
    report.blockers.push("The total competes with the selected quantity.");
    await save();
    expect(create().exitCode).toBe(0);
    const html = await readFile(output, "utf8");
    expect(html.match(/<nav\b[^>]*>[\s\S]*?<\/nav>/)?.[0]).toContain("Draft · not ready for approval");
    expect(html).toContain("The total competes with the selected quantity.");
  });
});
