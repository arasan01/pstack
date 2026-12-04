# Working with DESIGN.md

## Format and scope

DESIGN.md refers to the [Google format specification](https://github.com/google-labs-code/design.md/blob/main/docs/spec.md). Use it to communicate a product's visual identity to another designer or agent. A title, screenshots, and a record of UX decisions alone cannot supply reusable token values. Keep acceptance tests and interaction histories in the walkthrough and link them where they explain a component.

## Read, author and verify

1. Identify the product and theme governed by the file. Read machine-readable YAML from front matter and any interleaved YAML blocks. Each top-level schema key occurs at most once across the document. Trace a component reference such as `{colors.primary}` to its declared value.
2. Derive values from the implementation or an approved design. Give colors, typography, spacing, corners and component properties their actual types. Use the version of the format selected by the project. The [receipt example](examples/DESIGN.md) declares `version: alpha` and uses front matter. A legacy prose file can supply evidence for conversion.
3. Write the applicable level-two sections in specification order. The current order is Overview, Colors, Typography, Layout, Elevation & Depth, Shapes, Motion & Micro-interaction, Voice & Content Strategy, Components, and Do's and Don'ts. Omit irrelevant sections according to the spec. Describe how and when each design choice is applied.
4. Run the official checker on the actual file, for example `npx @google/design.md lint path/to/DESIGN.md`. Inspect warnings as well as errors. The CLI can report missing YAML as a warning. For a token-bearing deliverable, also export with `npx @google/design.md export --format dtcg path/to/DESIGN.md` and inspect the resulting values and aliases.
5. Compare the exported roles to a rendered component in its normal and alternate states. Check fonts at actual size, composited color pairs and the spacing on the governing surface. Report tool version, findings, and any visual drift separately. Passing token checks does not establish visual quality.

## Component rationale for a live mixer

![Music selected in a three-channel mixer, with focus on Muted and Music named in the inspector](../assets/studies/mixer.webp)

Example evidence for the channel-selection rule below. Record the selected row fill, focused button outline, and repeated inspector title as separate decisions in the project document. Replace this specimen with a capture of the implementation during handoff.

> **Channel selection.** Use the selection surface token on the active row. Repeat the selected channel name in the inspector heading. Keyboard focus has its own outline so an operator can focus the mute button while keeping the editing target visible.
>
> **Compact layout.** Keep the channel name, mute state and peak reading visible at the minimum supported dock width. Move routing details into the inspector. Verify by switching channels while one is muted.

Pair that rule with the [official platform examples](catalog.md) or a crop of the actual mixer. For handoff, trace one component from the document to its implementation and test one alternate state. In review mode, report drift and a proposed document or implementation change.

## Capture a visual decision that another team can reproduce

For a selected channel with a held clip, specify the surface, warning foreground and focus treatment together. Attach the [light/dark comparison](../visual-design/color.md) beside the component rationale and map its values to the appropriate tokens. Keep the contrast measurements, fault injection, graph gap policy and focus trace in the evaluation material. Link the two where a reader needs to reproduce the visual decision.
