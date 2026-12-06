---
name: interface-design-workflow-visual-specification
description: "Create, apply, or review a Google DESIGN.md. Choose a baseline, resolve tokens, and check that rendered components match their documented roles."
hide: true
---

# Work with a visual specification

Use the [Google DESIGN.md format](https://github.com/google-labs-code/design.md/blob/main/docs/spec.md) for visual identity. Keep acceptance checks and interaction histories in the task guide. Use a screenshot as evidence of appearance, not as a token declaration.

A review does not authorize editing `DESIGN.md`. A specification request does not authorize changing the interface.

## Initialize the project specification

Before sketching a new visual direction, find the app's project directory. In a monorepo, follow the existing specification and directory conventions.

1. If a `DESIGN.md` applies, read the parts for the target screen. Keep the existing specification instead of replacing it with a preset. Trace the tokens to rendered roles, component states, and platform choices.
2. If no specification applies, [choose one baseline](../human-interface-design/designbook/baselines/index.md) by the desired impression, platform, and least favorable working conditions. If none fits, write a project-specific `DESIGN.md`.
3. Place the file at the target project root before planning adaptations. For a baseline, run `node <human-interface-design-directory>/scripts/init-design.mjs <baseline-id> <project-directory>`. Resolve the script from `skill:human-interface-design`. It leaves an existing file untouched.
4. If the request stops at setup, report the file and stop. Otherwise, adapt the draft with the preview. Remove roles and components that do not apply. The file does not replace the example image or approve production changes.

## Write and check tokens

1. Identify the product, theme, and format version. Read YAML in front matter and section blocks. Declare each top-level key once. Trace references such as `{colors.primary}` to their values.
2. Use the implementation or approved design for colors, type, spacing, corners, and components. Use the schema's types. When converting prose, retain documented values unless the approved design changes them.
3. Use the applicable level-two sections in order: Overview, Colors, Typography, Layout, Elevation & Depth, Shapes, Motion & Micro-interaction, Voice & Content Strategy, Components, and Do's and Don'ts. Explain when to use each treatment.
4. Run `npx @google/design.md lint path/to/DESIGN.md`. Read warnings and errors, including warnings about missing YAML. If the file declares tokens, run `npx @google/design.md export --format dtcg path/to/DESIGN.md` and inspect the values and aliases.
5. Compare the declared roles and values with normal and alternate states in the rendered UI. Inspect actual text size, foregrounds against their real backgrounds, and spacing. Report the tool version, checker findings, and rendered differences separately.

Use the [illustrated specification index](../human-interface-design/designbook/design-md.md) for examples and capture guidance. Use [`skill:interface-design-workflow-evaluate`](../interface-design-workflow-evaluate/SKILL.md) to verify the task. A token check cannot tell you whether the interface uses the tokens or whether the task works.
