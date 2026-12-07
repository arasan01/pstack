# Reuse an interface component

Open the [component catalog](index.html) from a local checkout. Start with a component for one control or a block for a working arrangement of controls.

These are browser sketches of desktop, mobile, and TV interfaces. They are not native implementations for SwiftUI, UIKit, or other platform toolkits.

1. Choose a task and try the action in its preview. Open the linked Studio example when you need to see how the controls fit into a full app.
2. Open the copy instructions beside the preview. For a Studio workspace, start with an empty folder and keep the listed paths, including `designbook/examples/` and `library/`. The preview uses the original files. Copy just the listed markup, styles, and script for a single component.
3. Open the copied HTML in your browser with `file://`. The copy needs no server, build step, package install, or CDN.
4. Replace the sample data and edit the copied HTML and CSS to suit your app. Keep native controls, accessible names, and visible focus. Where a component uses JavaScript, load its classic script and call the `globalThis.HID` function shown in its source. Your app owns its data, commits, and history.

Edit your copy, not the Studio source. Set the component's `--hid-*` properties or edit its rules directly. The catalog stylesheet is only for browsing the catalog.

## Ask OMP to adapt a block

Attach the block's source in your first message so OMP starts with working code. Copy all files listed under [Paper batch proof](records/index.html#paper-proof) into `starter/` in your project. Run this command from your project root:

```sh
omp -p @starter/workbench.html @starter/workbench.css @starter/workbench.js @starter/evidence.js \
	'/skill:human-interface-design Adapt the attached Paper batch proof to compare two seed samples. Keep the comparison table, the release action for the selected sample, and per-record Undo. Read the three component stylesheets beside the attached files. Keep the result runnable with file://.'
```

The `@` arguments attach the existing HTML, CSS, and JavaScript to the request. The command does not install or generate a starter.
