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
  feature-title:
    fontSize: 15px
    fontWeight: 650
  attribute:
    fontSize: 12px
rounded:
  narrow-sheet: 6px
  historic-grip: 8px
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

## Source comparison

Identify each source on its own side of the moving cut. Give the river crossings, piers and district names enough contrast to orient a reader before zooming. Let floating tools diffuse map detail without tinting the paper.

In `full-app/index.html` preserve the shared camera, layer order, bookmarks and reversible keyboard or pointer reveal. Check both endpoints and the narrow 320 px reader. Source names must not intercept panning.

## Overview

[Map Layers](full-app/index.html) lets readers inspect published maps without editing them. Readers can compare the same crossing in two sources or identify the access route for a named feature. The fictional Greywater map and data are local.

The historical publication compares a paper survey with a night map. The flood publication pairs a modern map with independently ordered blue inundation layers. The thematic publication opens with a legend and no swipe. Give each publication its own controls so readers can tell which publication and source they are inspecting.

## Colors
+
+Use pale glass in light mode and charcoal glass in dark mode for tools, panels, and credits. Keep each map, its legend swatches, and the paired historic and modern labels in their source colors.

Align the warm paper survey and the dark modern map to the same geographic coordinates. In the modern flood publication, use olive for land and teal for water. In the thematic publication, use green for **Controlled** and amber for **Spreading**, with names and matching legend swatches. Reserve these colors for the map and its categories rather than the default window widgets. See `themes`, `categories`, and `layers` in [the atlas](full-app/atlas.js).

Reader tools use white and dark ink outside the historical publication. Historical tools use dark panels and pale text. Tool focus uses `#007bc2` in the light reader and `#47b4f6` in the historical reader. See the [reader styles](full-app/reader.css). The swipe grip uses a separate inset focus ring.

## Typography

Use the reader's `Avenir Next`, `Segoe UI`, `Arial`, `sans-serif` stack for controls. Set feature names at 15 px and attributes at 12 px. Keep the historical artwork's Georgia labels distinct from the modern artwork's system labels. Map labels have a contrasting halo. Do not reuse map lettering for form fields.

## Layout

Fill the viewport with the map. Keep the same world point at the center when panels open or close. Leave the map visible between edge tools, feature details, and the layer list. At 560 px and below, inset edge tools by 10 px and use bounded bottom sheets for bookmarks and feature details.

Keep the map tools, comparison divider, and attribution in place. Remove the historical title strip and Studio publication row. Keep the full publication title in the browser tab and the main region's accessible name.

Put the Studio publication choices beside the top-left map tools. Use short labels with full accessible names, and show which publication is selected. In the standalone reader, show **Compare maps** in the same spot as a link to the review gallery. Leave map gestures available in the space around the controls. At narrow widths, start top panels below the publication control and limit bottom sheets to the space below it.

## Elevation & Depth

Place reader controls over a single map. An anchored popup has a small tail pointing at the projected feature. Omit the tail when the popup is docked or the layout is narrow. Use borders and a short local shadow to separate controls from map detail. Do not add a decorative drop shadow or independent scale to either comparison plane.

## Shapes

Show a 2 px divider and a 32 px grip within a 48 px pointer target. The dark historical grip has 8 px corners and parallel marks. The light grip is circular, with a direction glyph. Keyboard focus adds a 2 px `#191919` band and a 2 px white band inside the grip. The inner white band remains distinct on the night map, and the dark band remains distinct against the paper survey. In forced colors, use a 2 px inset `Highlight` outline. See the [reveal styles](../../../library/spatial/comparison-reveal.css).

At either end of the divider's travel, keep the focus ring inside the 32 px grip. The ring must not change the divider position or the pointer target.

## Motion & Micro-interaction

[The viewport](full-app/map-viewport.js) applies the same camera transform to both map planes. Moving the divider changes only the screen-space clip. Pan and reveal follow input without a transition. Keyboard reveal moves the same clip without changing the camera.

## Voice & Content Strategy

Name sites and layers. Include the exact depth in each depth layer's label. Pair each thematic color with its category name. If the reader cannot get the current location, leave the map view unchanged and suggest searching by name. Mark the data as fictional in the attribution.

## Components

- **Registered comparison.** `.hid-reveal-grip` is a horizontal slider with `Home`, `End`, and arrow steps. Map **Home** resets the camera without changing the reveal position.
- **Publication navigation.** The Studio control switches between **History**, **Flood**, and **District**. Returning to a publication restores its camera, divider, layers, and feature details. The standalone gallery opens each publication at its own URL.
- **Layers and legend.** `.reader-panel-layers` shows named visibility and reorder controls in the flood publication. In the thematic publication, `.reader-panel-legend` explains the polygon colors without adding a reveal control. See [reader controls](full-app/reader-controls.js).
- **Feature details.** `.reader-popup` shows the feature name and groups its attributes. Use one stable ID for the selected feature's marker and details. After Back or reload, the [reader](full-app/reader.js) restores the committed camera, divider, layer order and visibility, selected feature, and popup state.

## Do's and Don'ts

Keep paper and earth colors in the cartography, without importing a photographic banner or outdoor marketing controls. Test the same crossing at both reveal endpoints. Do not move the landmark, edit the data, or reset layer state as a side effect of disclosure or comparison.
