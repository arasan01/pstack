import { readFile, realpath, stat, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";

const [project, app, image, evidence, ...rest] = process.argv.slice(2);
if (!project || !app || !/\.html?$/i.test(app) || !image || !/\.(?:avif|jpe?g|png|webp)$/i.test(image) || !evidence || rest.length) {
  console.error("Usage: node create-review.mjs <project-directory> <preview.html> <reference image> <visual-review.json>");
  process.exit(1);
}

const directory = dirname(resolve(app));
const output = join(directory, "review.html");
const escape = (text) => text.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
const inside = (parent, file) => {
  const path = relative(parent, file);
  return !isAbsolute(path) && path.split(sep)[0] !== "..";
};
async function localUrl(base, file) {
  const absolute = resolve(file);
  if (!inside(directory, absolute) || !inside(base, await realpath(absolute)) || !(await stat(absolute)).isFile()) {
    throw new Error("Preview and review assets must be files in the preview directory.");
  }
  return `./${relative(directory, absolute).split(sep).map(encodeURIComponent).join("/")}`;
}

function text(value, field) {
  if (typeof value !== "string" || !value.trim()) throw new Error(`visual-review.json: provide ${field}.`);
  return value.trim();
}

const pngHeader = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");
async function layout(base, evidenceDir, name, entry) {
  const path = resolve(evidenceDir, text(entry?.image, `${name}.image`));
  const url = await localUrl(base, path);
  const image = await readFile(path);
  if (image.length < 33 || !image.subarray(0, pngHeader.length).equals(pngHeader)) {
    throw new Error(`visual-review.json: ${name}.image must be a PNG capture.`);
  }
  const [width, height] = [image.readUInt32BE(16), image.readUInt32BE(20)];
  return { url, image, width, height, observation: escape(text(entry.observation, `${name}.observation`)) };
}

try {
  const specification = resolve(project, "DESIGN.md");
  const spec = await stat(specification).catch((error) => {
    if (error.code === "ENOENT" || error.code === "ENOTDIR") return null;
    throw error;
  });
  if (!spec?.isFile() || spec.size === 0) {
    throw new Error(`Place a non-empty DESIGN.md at ${specification} before creating the review.`);
  }
  const base = await realpath(directory);
  const report = JSON.parse(await readFile(evidence, "utf8"));
  const evidenceDir = dirname(resolve(evidence));
  const task = escape(text(report?.task, "the task"));
  const state = escape(text(report?.state, "the matching task state and viewport"));
  const description = escape(text(report?.reference, "the deciding cue in the reference"));
  const study = report.referenceStudy;
  const entry = escape(text(study?.entry, "referenceStudy.entry"));
  const action = escape(text(study?.action, "referenceStudy.action"));
  const observed = escape(text(study?.observed, "referenceStudy.observed"));
  const source = escape(text(study?.source, "referenceStudy.source"));
  const referenceCheck = escape(text(report?.referenceCheck, "how the chosen screen compares with the reference"));
  if (!Array.isArray(report.blockers)) throw new Error("visual-review.json: provide a blockers list.");
  const blockers = report.blockers.map((finding) => escape(text(finding, "each blocker")));
  const [appUrl, imageUrl, chosen, rejected] = await Promise.all([
    localUrl(base, app),
    localUrl(base, image),
    layout(base, evidenceDir, "chosen", report.chosen),
    layout(base, evidenceDir, "rejected", report.rejected),
  ]);
  if (!chosen.width || !chosen.height || chosen.width !== rejected.width || chosen.height !== rejected.height) {
    throw new Error("Capture both layouts at the same viewport size.");
  }
  if (chosen.image.equals(rejected.image)) throw new Error("Capture two distinct layouts; the images are identical.");
  const title = blockers.length ? "Design review draft" : "Design review";
  await writeFile(output, `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>
  html { color-scheme: light dark; }
  body { margin: 0; font: 1rem system-ui; display: grid; grid-template-rows: auto minmax(0, 1fr); height: 100dvh; }
  nav { display: flex; flex-wrap: wrap; gap: .5rem; padding: .5rem; border-bottom: 1px solid GrayText; }
  button { font: inherit; min-height: 2.25rem; padding-inline: .8rem; }
  .draft { flex-basis: 100%; font-weight: 650; }
  button[aria-pressed="true"] { background: Highlight; color: HighlightText; }
  iframe { border: 0; width: 100%; height: 100%; }
  #reference, #comparison { overflow: auto; }
  #comparison { padding: 1rem; }
  .layouts { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 19rem), 1fr)); gap: 1rem; }
  .layouts figure { margin: 0; padding: 0; }
  figure { max-width: 80rem; margin: 1rem auto; padding-inline: 1rem; }
  img { display: block; max-width: 100%; height: auto; }
  figcaption { margin-top: .6rem; overflow-wrap: anywhere; }
  [hidden] { display: none !important; }
</style>
<nav aria-label="Design review">
  <button type="button" aria-controls="preview" aria-pressed="true">Preview</button>
  <button type="button" aria-controls="reference" aria-pressed="false">Reference</button>
  <button type="button" aria-controls="comparison" aria-pressed="false">Layout comparison</button>
  ${blockers.length ? '<span class="draft">Draft · not ready for approval</span>' : ""}
</nav>
<iframe id="preview" title="Working preview" src="${appUrl}"></iframe>
<section id="reference" aria-label="Reference" hidden>
  <figure>
    <img src="${imageUrl}" alt="${description}">
    <figcaption>
      <p>${description}</p>
      <dl>
        <dt>Example</dt><dd>${entry}</dd>
        <dt>Action</dt><dd>${action}</dd>
        <dt>Observed result</dt><dd>${observed}</dd>
        <dt>Implementation</dt><dd>${source}</dd>
      </dl>
    </figcaption>
  </figure>
</section>
<section id="comparison" aria-labelledby="comparison-title" hidden>
  <h1 id="comparison-title">${title}</h1>
  <p>${task}</p>
  <p>${state} · Capture: ${chosen.width} × ${chosen.height} px</p>
  <p>${referenceCheck}</p>
  ${blockers.length ? `<h2>Not ready for approval</h2><ul>${blockers.map((finding) => `<li>${finding}</li>`).join("")}</ul>` : ""}
  <div class="layouts">
    <figure><img src="${chosen.url}" alt="Chosen layout"><figcaption>${chosen.observation}</figcaption></figure>
    <figure><img src="${rejected.url}" alt="Rejected layout"><figcaption>${rejected.observation}</figcaption></figure>
  </div>
</section>
<script>
  const buttons = document.querySelectorAll('nav button');
  for (const button of buttons) button.addEventListener('click', () => {
    for (const choice of buttons) {
      const active = choice === button;
      choice.setAttribute('aria-pressed', String(active));
      document.getElementById(choice.getAttribute('aria-controls')).hidden = !active;
    }
  });
</script>
</html>
`, { flag: "wx" });
  console.log(output);
} catch (error) {
  console.error(error.code === "EEXIST" ? `Review entry already exists: ${output}` : error.message);
  process.exitCode = 1;
}
