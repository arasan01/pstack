---
name: interface-design-workflow-visual-specification
description: "Create, apply, or review a Google DESIGN.md. Choose a baseline, resolve tokens, and check that rendered components match their documented roles."
hide: true
---

# Work with a visual specification

Use the [Google DESIGN.md format](https://github.com/google-labs-code/design.md/blob/main/docs/spec.md) to record visual decisions. Keep task acceptance and interaction history in the task guide. A screenshot shows appearance. It does not declare tokens.

A request to review a specification does not authorize edits to it. A request for a specification does not authorize UI changes.

## Initialize the project specification

Before sketching a new visual direction, find the app's project directory. In a monorepo, follow the existing specification and directory conventions.

1. If a `DESIGN.md` applies, read the parts for the target screen. Keep the file and trace its tokens to their rendered roles, states, and platform choices.
2. If no specification applies and the task has a worked example, use the example's rendered color roles, type, and spacing to start the project file. Use a [visual baseline](../human-interface-design/designbook/baselines/index.md) only for a setup request or a visual decision the example does not cover.
3. Put the file at the project root before writing interface code, including for a standalone HTML preview. To install a baseline, run `node <human-interface-design-directory>/scripts/init-design.mjs <baseline-id> <project-directory>`. The command leaves existing files untouched.
4. For a setup-only request, report the path and stop. Otherwise, continue with the [main design workflow](../human-interface-design/SKILL.md#design-and-build-an-interface). Remove roles and components that do not apply.

## Write and check tokens

1. Identify the product, theme, and format version. Read YAML in front matter and section blocks. Declare each top-level key once. Trace references such as `{colors.primary}` to their values.
2. Use the implementation or approved design for colors, type, spacing, corners, and components. Use the schema's types. When converting prose, retain documented values unless the approved design changes them.
3. Use the applicable level-two sections in order: Overview, Colors, Typography, Layout, Elevation & Depth, Shapes, Motion & Micro-interaction, Voice & Content Strategy, Components, and Do's and Don'ts. Explain when to use each treatment.
4. Run `npx @google/design.md lint path/to/DESIGN.md`. Read warnings and errors, including warnings about missing YAML. If the file declares tokens, run `npx @google/design.md export --format dtcg path/to/DESIGN.md` and inspect the values and aliases.
5. Compare the declared roles and values with normal and alternate states in the rendered UI. Inspect actual text size, foregrounds against their real backgrounds, and spacing. Report the tool version, checker findings, and rendered differences separately.

See the [illustrated specification index](../human-interface-design/designbook/design-md.md) for examples and capture guidance. To verify the task, use [`skill:interface-design-workflow-evaluate`](../interface-design-workflow-evaluate/SKILL.md). A token check alone does not show how the interface renders or behaves.
