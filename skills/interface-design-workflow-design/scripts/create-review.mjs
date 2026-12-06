import { stat, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";

const [project, app, image, caption, ...rest] = process.argv.slice(2);
if (!project || !app || !/\.html?$/i.test(app) || !image || !/\.(?:avif|jpe?g|png|webp)$/i.test(image) || !caption?.trim() || rest.length) {
  console.error('Usage: node create-review.mjs <project-directory> <preview.html> <local image> "Reference and what to observe"');
  process.exit(1);
}

const directory = dirname(resolve(app));
const output = join(directory, "review.html");
const escape = (text) => text.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
const localUrl = async (file) => {
  const absolute = resolve(file);
  const path = relative(directory, absolute);
  const segments = path.split(sep);
  if (isAbsolute(path) || segments[0] === ".." || !(await stat(absolute)).isFile()) {
    throw new Error("The preview and reference must be local files in the preview directory.");
  }
  return `./${segments.map(encodeURIComponent).join("/")}`;
};

try {
  const specification = resolve(project, "DESIGN.md");
  const spec = await stat(specification).catch((error) => {
    if (error.code === "ENOENT" || error.code === "ENOTDIR") return null;
    throw error;
  });
  if (!spec?.isFile() || spec.size === 0) {
    throw new Error(`Place a non-empty DESIGN.md at ${specification} before creating the review.`);
  }
  const [appUrl, imageUrl] = await Promise.all([localUrl(app), localUrl(image)]);
  const description = escape(caption.trim());
  await writeFile(output, `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Design review</title>
<style>
  html { color-scheme: light dark; }
  body { margin: 0; font: 1rem system-ui; display: grid; grid-template-rows: auto minmax(0, 1fr); height: 100dvh; }
  nav { display: flex; gap: .5rem; padding: .5rem; border-bottom: 1px solid GrayText; }
  button { font: inherit; min-height: 2.25rem; padding-inline: .8rem; }
  button[aria-pressed="true"] { background: Highlight; color: HighlightText; }
  iframe { border: 0; width: 100%; height: 100%; }
  #reference { overflow: auto; }
  figure { max-width: 80rem; margin: 1rem auto; padding-inline: 1rem; }
  img { display: block; max-width: 100%; height: auto; }
  figcaption { margin-top: .6rem; }
  [hidden] { display: none !important; }
</style>
<nav aria-label="Design review">
  <button type="button" aria-controls="preview" aria-pressed="true">Preview</button>
  <button type="button" aria-controls="reference" aria-pressed="false">Reference</button>
</nav>
<iframe id="preview" title="Working preview" src="${appUrl}"></iframe>
<section id="reference" aria-label="Reference" hidden>
  <figure>
    <img src="${imageUrl}" alt="${description}">
    <figcaption>${description}</figcaption>
  </figure>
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
