# Working with DESIGN.md

## Read and apply

Locate the document governing the screen (repository root, app, or package), its theme tokens, and one implemented component. Identify the screen's surface, theme and density. Reuse documented semantic names. When the document and implementation disagree, record the exact token or behavior, its scope, and the evidence for each. If the discrepancy changes the requested result and authority is unclear, surface the decision.

## Create or update

For an explicit DESIGN.md task, write the document in the project's existing format and location, or at the app root for a new single-app project. Start from real components, approved designs, and theme definitions. Label proposed changes. For a revision, change the affected sections and keep unrelated product decisions intact.

| Section | What another designer needs to reproduce |
| --- | --- |
| Purpose and scope | Primary task, target surfaces, input methods, themes and scope of exceptions |
| Visual foundations | Semantic colors, type roles, spacing, borders, elevation and density, with links to authoritative tokens |
| Components and states | Anatomy, hierarchy, focus, selection, unavailable and error states with named examples |
| Platform adaptations | What survives resize, what moves, host-owned interactions and differences by input |
| Visual references and checks | Small annotated examples, their source or provenance, and an observable acceptance task |

For a project using Google's DESIGN.md format, follow its [format specification](https://github.com/google-labs-code/design.md/blob/main/docs/spec.md) for structured YAML tokens and Markdown rationale. Keep the project's token names and value types. For a prose-based document, link to the existing token definitions to keep values traceable.

## Example excerpt for a live mixer

![Music selected in a three-channel mixer, with focus on Muted and Music named in the inspector](../assets/studies/mixer.webp)

Example evidence for the channel-selection rule below. Record the selected row fill, focused button outline, and repeated inspector title as separate decisions in the project document. Replace this specimen with a capture of the implementation during handoff.

> **Channel selection.** Use the selection surface token on the active row. Repeat the selected channel name in the inspector heading. Keyboard focus has its own outline so an operator can focus the mute button while keeping the editing target visible.
>
> **Compact layout.** Keep the channel name, mute state and peak reading visible at the minimum supported dock width. Move routing details into the inspector. Verify by switching channels while one is muted.

Pair that rule with the [official platform examples](catalog.md) or a crop of the actual mixer. For handoff, trace one component from the document to its implementation and test one alternate state. In review mode, report drift and a proposed document or implementation change.

## Capture a visual decision that another team can reproduce

For a selected channel with a held clip, specify the surface, warning foreground, focus treatment and their simultaneous appearance in each theme. Attach the [light/dark comparison](../visual-design/color.md), name the actual project tokens, and record which adjacent pairs were measured. For a graph, record units, scale, gap policy, and measurement point. For a moving item, record its final focus and reduced-motion behavior. Link each rule to the smallest reproducible example and the task that would fail if the rule changed.
