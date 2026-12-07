# Build a preview or reuse a component

Open the [component catalog](index.html) from a local checkout. These are browser sketches, not native implementations for SwiftUI, UIKit, or other platform toolkits.

## Start a desktop preview in Studio Shell

Try [Paper batch proof in Studio Shell](workspace/host/index.html). For your app, follow the [Studio Shell copy steps](workspace/index.html#studio-app) before writing the work HTML.

Copy the five files in `library/workspace/host/` together into your project root. Register the app in the copied `index.html` and put the working screen in `work/index.html`. Open and share the copied `index.html`. Keep the shell styles and scripts unchanged. Studio Shell owns the window title and window behavior. Your app owns the work area, its data, and what users can change, commit, or undo.

Start with one working decision. Put the object, evidence, and action in the first view. Show a second case where the evidence changes the decision. Make clear what each action changes and what it leaves alone.

The preview runs without a server, build step, package install, CDN, or generator. Keep existing apps in their current hosts. Mobile and TV previews keep their own shells.

### Ask OMP to start the desktop preview

After copying the five files into your project root, run this command from that directory. The `@` argument attaches the `index.html` you will open:

```sh
omp -p @index.html \
	'/skill:human-interface-design Make a local desktop preview for receiving equipment. Start with DESIGN.md and use the copied index.html as the entry point. Register the app there and build work/index.html. Open on the selected shipment. Align ordered and received quantities in the item table. Show the damage photo for the selected item near its condition details. Let the user accept an intact item or hold a damaged item, even when the counts match. Each action changes only the selected item. Keep the shell files unchanged and open index.html with file://.'
```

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
