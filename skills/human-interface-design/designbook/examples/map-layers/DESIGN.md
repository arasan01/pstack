---
version: alpha
name: Contour Register
description: Published map reader with shared geographic registration and publication-specific controls.
colors:
  primary: '#303236'
  panel: '#ffffff'
  focus: '#007bc2'
  rule: '#dbdee2'
  historic-land: '#e5d6b4'
  historic-ink: '#50432b'
  noon-land: '#82936c'
  noon-water: '#547b83'
  controlled: '#86aa69'
  spreading: '#f3bb61'
  dark-panel: '#292929'
  dark-ink: '#f1f1f1'
  dark-focus: '#47b4f6'
typography:
  reader:
    fontFamily: "'Avenir Next', 'Segoe UI', Arial, sans-serif"
    fontSize: 13px
    lineHeight: 1.35
  publication-title:
    fontSize: 18px
    fontWeight: 500
    lineHeight: 1.13
  feature-title:
    fontSize: 15px
    fontWeight: 650
  attribute:
    fontSize: 12px
rounded:
  narrow-sheet: 6px
  historic-grip: 2px
spacing:
  edge: 16px
  narrow-edge: 10px
  tool: 32px
  swipe-hit: 48px
components:
  corner-tool:
    backgroundColor: '{colors.panel}'
    textColor: '{colors.primary}'
    height: '{spacing.tool}'
  historical-title:
    backgroundColor: '{colors.dark-panel}'
    textColor: '{colors.panel}'
    typography: '{typography.publication-title}'
  survey:
    backgroundColor: '{colors.historic-land}'
    textColor: '{colors.historic-ink}'
  feature-panel:
    backgroundColor: '{colors.panel}'
    textColor: '{colors.primary}'
    typography: '{typography.feature-title}'
  controlled-swatch:
    backgroundColor: '{colors.controlled}'
  spreading-swatch:
    backgroundColor: '{colors.spreading}'
---

## Overview

[Map Layers](full-app/index.html) is a published map reader, not a map editor. A reader compares the same crossing under two sources or identifies the access route for a named feature. The fictional Greywater map and data are local.

The historical publication compares a paper survey and a night map. The flood publication pairs a modern map and independently ordered blue inundation layers. The thematic publication opens with a legend and no swipe. Keep these alternatives distinct. Joining all their tools would hide which publication and source the reader is inspecting.

## Colors

A warm paper survey sits against a dark modern map with shared geographic registration. Olive land and teal water separate the same geography in the modern flood publication. The thematic publication uses green for **Controlled** and amber for **Spreading**, with names and matching legend swatches. These colors belong to the map or its categories, not the default window widgets. See `themes`, `categories`, and `layers` in [the atlas](full-app/atlas.js).

Reader tools use white and dark ink outside the historical publication. The historical title and tools use dark panels and pale text. Tool focus uses `#007bc2` in the light reader and `#47b4f6` in the historical reader. See the [reader styles](full-app/reader.css). The swipe grip uses a separate inset focus ring.

## Typography

Use the reader's `Avenir Next`, `Segoe UI`, `Arial`, `sans-serif` stack for controls. The 18 px historical title drops to 16 px in the narrow layout. Set feature names at 15 px and attributes at 12 px. Keep the historical artwork's Georgia labels distinct from the modern artwork's system labels. Map labels have a contrasting halo. Do not reuse map lettering for form fields.

## Layout

Fill the viewport with cartography. Keep the map camera centered on the same world point whether the sidebar controls are open or closed. At wide widths, leave the map visible between edge controls, anchored or docked feature details, and a separate layer list. At 560 px and below, inset edge tools by 10 px and let the title wrap. Bookmarks and feature details can occupy a bounded bottom sheet rather than making a second map column.

## Elevation & Depth

Treat reader controls as overlays over one map. An anchored popup has a small tail pointing at the projected feature. Docking or the narrow layout removes the need for an anchored tail. Borders and a short local shadow separate controls from map detail; do not add a decorative drop shadow or independent scale to either comparison plane.

## Shapes

Show a 2 px divider and a 32 px grip within a 48 px pointer target. The dark historical grip has 2 px corners and parallel marks. The light grip is circular, with a direction glyph. Keyboard focus adds a 2 px `#191919` band and a 2 px white band inside the grip. The inner white band remains distinct on the night map, and the dark band remains distinct against the paper survey. In forced colors, use a 2 px inset `Highlight` outline. See the [viewport styles](full-app/map-viewport.js#L25).

Keep the ring within the 32 px grip at either end. It must not change the divider position or the pointer target.

## Motion & Micro-interaction

[The viewport](full-app/map-viewport.js) sends the same camera transform to both map planes. The divider moves a screen-space clip, not a map. Pan and reveal follow input without a transition. Keyboard reveal moves the same clip, independent of the camera.

## Voice & Content Strategy

Name sites and layers. Use the exact depth in a layer label, and pair a thematic color with a category name. If current location cannot be obtained, keep the current map and suggest named search. Mark the data as fictional in the attribution.

## Components

- **Registered comparison.** `.map-swipe-grip` is a horizontal slider with `Home`, `End`, and arrow steps. The viewport applies one camera transform to both planes. Map **Home** resets the camera without changing the reveal position.
- **Layers and legend.** `.reader-panel-layers` shows named visibility and reorder controls in the flood publication. The thematic publication uses `.reader-panel-legend` to explain its polygon colors, not to offer another reveal. See [reader controls](full-app/reader-controls.js).
- **Feature details.** `.reader-popup` names the feature and keeps attributes together. A selection uses one stable ID for the marker and detail. The [reader](full-app/reader.js) restores the committed camera, divider, layer order and visibility, feature, and popup state after Back or reload.

## Do's and Don'ts

Keep paper and earth colors in the cartography, without importing a photographic banner or outdoor marketing controls. Test the same crossing at both reveal endpoints. Do not move the landmark, edit the data, or reset layer state as a side effect of disclosure or comparison.
