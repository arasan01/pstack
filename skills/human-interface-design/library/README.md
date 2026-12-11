# Build a preview or reuse a component

Open the [component catalog](index.html) from a local checkout. These are browser sketches, not native implementations for SwiftUI, UIKit, or other platform toolkits.

The shadcn registry is local only. Never publish it, host it as a remote registry, or upload Studio or project files and assets to a registry service. Use local item files and dependencies only.

## Adapt a working area

Set `HID` to the absolute path of the directory containing this skill's `SKILL.md`. Run the commands from the target project so `./mockup` stays in the project, outside the installed skill. Search by the operation you want to keep. Pick the item whose [working example](../designbook/catalog.md#choose-a-studio-example-for-a-visual-reference) lets you perform that operation. For example, to edit subtitles against a recording:

```sh
node "$HID/scripts/studio-find.mjs" subtitle timing
node "$HID/scripts/studio-add.mjs" subtitle-fit-cue-editor-synchronized-with-media ./mockup
```

Open the printed `file://` URL. Use the window link for a desktop mockup or the standalone entry to inspect the app itself. The installer copies the original work area, dependencies, and local assets. It skips identical files and refuses conflicting files. Use a fresh destination to avoid overwriting edits.

For the cached shadcn CLI, use the same item and destination with `--shadcn`:

```sh
node "$HID/scripts/studio-add.mjs" subtitle-fit-cue-editor-synchronized-with-media ./mockup --shadcn
```

This uses shadcn 4.24.1 offline. If it is not cached, omit `--shadcn`. Neither path needs a server. Use `interface-studio` instead of the example ID to install the full launcher.

Try the action in the copy before editing. Record what to keep in `DESIGN.md`. [Check the styles](#check-that-the-work-area-keeps-its-styles) and [capture the installed view](#compare-the-rendered-work-area). Adapt the renderer or data file rather than rebuilding the workspace. In [registry.json](../registry.json), `meta.entry` identifies an app. For a block, `meta.reference` identifies its app and `meta.source` points to the block.

The manifest uses [shadcn's universal item contract](https://github.com/shadcn-ui/ui/blob/e4734c7c1a09272e5fad0713cee2b35979eedad4/packages/registry/src/registry/utils.ts#L28-L59): `registry:item` with explicit `registry:file` targets. List only UTF-8 source files in shadcn. Keep recordings, raster images, video, and fonts out of the registry, including item metadata.

### Check that the work area keeps its styles

Choose the app-specific stylesheets that define the regions you plan to keep. Use their paths relative to the original entry, not shell or utility CSS. For the Subtitle Editor's cue editor and waveform:

```sh
bun "$HID/scripts/check-work-area.mjs" subtitle-fit-cue-editor-synchronized-with-media ./mockup subtitle.css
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

Pass the part ID directly to `studio-add.mjs`. App-specific parts include their example's assets. A standalone control without an entry supplies source files to embed in your own page.

### Copy local assets for an example

`studio-add.mjs` reads [studio-assets.json](../studio-assets.json) separately from the shadcn registry. Do not add binary files to the registry. To check that the copy includes local media, install `file-bay` and play `Mix.wav` in Project and Delivery. The recordings should sound different.

When registering an example, put its media paths under the same item name in `studio-assets.json`. Each `path` starts at the skill directory. Each `target` starts at the destination and preserves the relative layout under `studio/`. Omit the item from the asset list if it needs no separate assets.

To check local installation and asset copies, run `npm exec --offline --yes --package=shadcn@4.24.1 -- node tools/check-studio-registry.mjs` from the repository root. The check rejects remote registry dependencies and package installs before it invokes shadcn. It builds the registry in a temporary directory and compares the installed copies with their originals.

## Start a desktop preview in Studio Shell

Desktop examples and their parts include `studio-window`. Keep the entire printed preview URL, including its fragment. The shared host loads the installed work area in a movable, resizable window. Edit the app files rather than its wrapper. To make a permanent entry for an adapted app, set `data-app-src` and `data-app-name` on `#desktop` as in the [Studio Shell registration](workspace/index.html#studio-app). A fixed entry takes precedence over URL parameters.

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
