# Build a preview or reuse a component

Open the [component catalog](index.html) from a local checkout. These are browser sketches, not native implementations for SwiftUI, UIKit, or other platform toolkits.

The shadcn registry is local only. Never publish it, host it as a remote registry, or upload Studio or project files and assets to a registry service. Use local item files and dependencies only.

## Adapt a working area

1. [Find a Studio example by operation](../designbook/catalog.md#choose-a-studio-example-for-a-visual-reference). Start from a working view that already has the layout, controls, and interactions you need. If only the shell fits, choose another view. Find the item in [registry.json](../registry.json). `meta.entry` gives the installed app entry. For a block, `meta.reference` gives the installed entry and `meta.source` points to the files for that block.
2. Install the item in the target project. Run the commands below from the skill directory in a POSIX shell. Set `item` to the chosen ID. Set `project` to the target project if it already exists.
3. If the example needs [separate local assets](#copy-local-assets-for-an-example), copy them. Use the block's `meta.example` as the asset item if you installed a block. Open the installed entry with `file://` and perform the operation. Record the styles and regions to keep in `DESIGN.md`. [Check the styles](#check-that-the-work-area-keeps-its-styles) and [capture the installed view](#compare-the-rendered-work-area) before editing.
4. Limit edits to the installed files that own the changes. Start with the relevant renderer or data file and edit the entry only if needed. Keep the inherited layout, styles, and matching markup. Remove unrelated controls. Add a control only when the installed view cannot support a required action.

```sh
skill=$(pwd -P)
registry=$(mktemp -d)
project=$(mktemp -d)
item=subtitle-fit-cue-editor-synchronized-with-media
npm exec --offline --yes --package=shadcn@4.24.1 -- shadcn build --cwd "$skill" --output "$registry"
(cd "$registry" && npm exec --offline --yes --package=shadcn@4.24.1 -- shadcn add "$item.json" --cwd "$project")
```

Run `add` from the built registry directory so shadcn can resolve relative dependencies. Omit `--overwrite` to keep the CLI's conflict prompt. If a block depends on an app, adapt its installed view instead of creating a parallel view from utility classes. Open the result without a server; Node and shadcn are only for authoring.

If the pinned CLI is not cached, [copy the source directly](#reuse-a-standalone-block-or-a-single-component) or copy the matching example and its local dependencies. Do not switch to an online registry.

The manifest uses [shadcn's universal item contract](https://github.com/shadcn-ui/ui/blob/e4734c7c1a09272e5fad0713cee2b35979eedad4/packages/registry/src/registry/utils.ts#L28-L59): `registry:item` with explicit `registry:file` targets. List only UTF-8 source files in shadcn. Keep recordings, raster images, video, and fonts out of the registry, including item metadata.

### Check that the work area keeps its styles

Choose the app-specific stylesheets that define the regions you plan to keep. Use their paths relative to the original entry, not shell or utility CSS. For the Subtitle Editor's cue editor and waveform:

```sh
bun "$skill/scripts/check-work-area.mjs" subtitle-fit-cue-editor-synchronized-with-media "$project" subtitle.css
```

Run the same command on the installed work area before and after editing. For a block with an outer shell entry, pass `--entry=<installed-html-path>` before the stylesheet paths to select the installed work-area HTML. The check requires the installed entry to still link those original files with matching contents. If it fails, restore the original links and styles instead of selecting a different stylesheet after the edit.

A passing check confirms that links and file contents match. It does not show that the original rules still style the work area. Open both versions at the same size and confirm those rules still apply to the intended regions. Scope new CSS to the missing behavior or control, not the inherited layout.

### Compare the rendered work area

Before editing, pick the visible regions under `Keep` in `DESIGN.md`. Include geometry and type or color. Use the work area, not the shell. Leave out properties you intend to change and record them under `Replace` before editing.

Open the installed copy before editing and move to the working view. Add `within: '<selector>'` when a region must stay under a specific ancestor. Use `box-left` and `box-top` to measure its position from that ancestor's border box, or from the viewport without `within`. Use `box-width` and `box-height` for size. In OMP's JavaScript `eval`, set `skill` to the absolute skill directory and import the helper:

```js
const {captureWorkArea, compareWorkArea} = await import(`${skill}/scripts/work-area-render.mjs`);
const kept = [
  { selector: '#waveform', within: '.timing', properties: ['box-top', 'box-height', 'background-color'] },
  { selector: '.fields', within: '.editor', properties: ['box-width', 'grid-template-rows'] },
];
const probe = `(${captureWorkArea})(${JSON.stringify(kept)})`;
const before = await reference.evaluate(probe);
```

Use selectors and properties from the chosen work area. `reference` and `adapted` are browser tabs or frames. After editing, open the equivalent working state at the same viewport and scale:

```js
const differences = compareWorkArea(before, await adapted.evaluate(probe));
if (differences.length) throw new Error(JSON.stringify(differences, null, 2));
```

Use the same region list for both captures. Restore unexpected changes instead of removing selectors after editing. Capture the first view and the state where the user acts. Inspect both at working size and at the smallest supported size. Matching values and ancestor selectors do not show that the operation still works. Perform it again.

### Install an individual part

For a request limited to a single control, use an item such as `scrollable-tab-rail` or `navigation-rail`. Follow `meta.source` for the markup and mounting call. For an app-specific part, find its item in the app's `meta.components`. The installation also brings its original work area so you can operate the part in context. `meta.sourceModules` lists supporting code, not additional controls.

For an app-specific part with separate media, set `item` to its `meta.example` **after** `add` and use the asset copy step below. To install all of Studio instead of an individual app, use `interface-studio`.

### Copy local assets for an example

Shadcn does not install media. [studio-assets.json](../studio-assets.json) lists the existing assets each example needs, separately from the shadcn registry. For example, set `item=file-bay` **before** running `add` above to install the File Bay source. Then run this command with the same `item`, `skill`, and `project` values:

<!-- The local registry check exercises this copy procedure. -->
```sh
node --input-type=module - "$skill" "$project" "$item" <<'JS'
import { constants, copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const [skill, project, item] = process.argv.slice(2)
const assets = JSON.parse(readFileSync(join(skill, 'studio-assets.json'), 'utf8'))
for (const { path, target } of assets[item] ?? []) {
	const source = join(skill, path)
	const destination = join(project, target)
	if (existsSync(destination) && readFileSync(source).equals(readFileSync(destination))) continue
	mkdirSync(dirname(destination), { recursive: true })
	copyFileSync(source, destination, constants.COPYFILE_EXCL)
}
JS
```

The command copies the original bytes. It skips identical files and stops rather than overwriting different contents. For File Bay, open `studio/designbook/examples/file-bay/full-app/index.html` under the destination with `file://`. Select `Mix.wav` in Project and Delivery to hear the difference. The preview needs neither the CLI nor a server.

When registering an example, put its media paths under the same item name in `studio-assets.json`. Each `path` starts at the skill directory. Each `target` starts at the destination and preserves the relative layout under `studio/`. Omit the item from the asset list if it needs no separate assets.

To check local installation and asset copies, run `npm exec --offline --yes --package=shadcn@4.24.1 -- node tools/check-studio-registry.mjs` from the repository root. The check rejects remote registry dependencies and package installs before it invokes shadcn. It builds the registry in a temporary directory and compares the installed copies with their originals.

## Start a desktop preview in Studio Shell

First adapt the work area above. Add the `paper-proof` item in a separate temporary folder to obtain the working [Studio Shell registration](workspace/index.html#studio-app). Copy the shell entry and its shell styles and scripts. Point `data-app-src` at the adapted entry relative to the shell. Register the app name in the shell, not in a second title bar. The paper proof is an example of how to attach a work area, not the default work area.

Open the shell entry with `file://`. Keep the shell styles and scripts unchanged. Keep existing mobile and TV work in its platform shell.

## Reuse a standalone block or a single component

Use a block for a working arrangement of controls or a component for one control. For a new desktop preview, put the reused pieces in the app's work area rather than using a standalone block as the entry.

1. Choose a task and try the action in its preview. Open the linked Studio example to see how the controls fit into a full app.
2. Follow the copy instructions beside the preview. For a standalone block, copy the listed files and keep their relative paths. For a single component, copy only the listed markup, styles, and any required script.
3. Open the copied preview with `file://`.
4. Replace the sample data and edit the copied HTML and CSS to suit your app. Keep native controls, accessible names, and visible focus. If the component uses JavaScript, load its classic script and call the `globalThis.HID` function shown in its source.

Edit your copy, not the Studio source. Set the component's `--hid-*` properties or edit its rules directly. The catalog stylesheet is only for browsing the catalog.

### Ask OMP to adapt a standalone block

Attach the block's source in your first message so OMP starts with working code. Copy all files listed under [Paper batch proof](records/index.html#paper-proof) into `starter/` in your project. Run this command from your project root:

```sh
omp -p @starter/workbench.html @starter/workbench.css @starter/workbench.js @starter/evidence.js \
	'/skill:human-interface-design Adapt the attached Paper batch proof as a standalone block for comparing two seed samples. Start at the release decision. Show both samples against the germination and moisture limits in one table. Both meet the germination limit, but only one meets the moisture limit. Show why there is no release when neither sample meets both limits. Release applies only to the selected, qualifying sample. Undo reverses only the chosen release record. Read the three component stylesheets beside the attached files. Keep the result runnable with file://.'
```

The `@` arguments attach the existing HTML, CSS, and JavaScript to the request. The command does not install or generate a starter.
