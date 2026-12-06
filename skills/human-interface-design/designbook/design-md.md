# Working with DESIGN.md

## Format and scope

Use the [Google DESIGN.md format specification](https://github.com/google-labs-code/design.md/blob/main/docs/spec.md) to describe a product's visual identity for another designer or agent. Declare reusable token values. Screenshots and UX decisions are references, not token definitions. Keep acceptance tests and interaction histories in the walkthrough. Link to them where they explain a component.

## Read, author and verify

1. Identify the product and theme the file describes. Read the YAML in the front matter and in any blocks between sections. Each top-level schema key can appear only once in the document. Trace references such as `{colors.primary}` to their declared values.
2. Use values from the implementation or an approved design. Declare colors, typography, spacing, corners, and component properties with their schema types. Use the format version selected by the project. The studio specifications declare `version: alpha`. If you are converting a prose file, use its documented values as evidence.
3. Write the applicable level-two sections in specification order. The current order is Overview, Colors, Typography, Layout, Elevation & Depth, Shapes, Motion & Micro-interaction, Voice & Content Strategy, Components, and Do's and Don'ts. Omit sections that do not apply. Explain where and when to use each design choice.
4. Run the official checker on the actual file: `npx @google/design.md lint path/to/DESIGN.md`. Read the warnings and errors. The checker may warn rather than fail when YAML is missing. If the file declares tokens, run `npx @google/design.md export --format dtcg path/to/DESIGN.md`. Inspect the exported values and aliases.
5. Compare the exported roles to the rendered component in its normal and alternate states. Check text at its actual size, color pairs as they appear together, and spacing in the intended layout. Report the tool version, checker findings, and visual differences separately. Passing token checks does not verify the rendered design.

## Study specifications

Each of the 35 [studio studies](examples/index.html) has its own `DESIGN.md`. The links below serve two different purposes: the specification describes the study's visual system; the product reference shows an interface used for similar work. The visual themes adapt separate references from [Oh My Design](https://github.com/kwakseongjae/oh-my-design); the products in the table informed the work itself, not the branding. The [application walkthroughs](workspace-families.md) and [industry exercises](industry-studio.md) explain the local controls and show where the studies take a different approach.

| Study specification | Product reference | Design question |
| --- | --- | --- |
| [Beat Grid](examples/beat-grid/DESIGN.md) | [Logic Pro Step Sequencer](https://support.apple.com/en-us/102117) | How does an edit change one hit without changing its place in a pattern? |
| [Cue Desk](examples/cue-desk/DESIGN.md) | [vMix](https://www.vmix.com/help28/GettingStarted.html) | How does the operator prepare a source without sending it to air? |
| [Mix Booth](examples/mix-booth/DESIGN.md) | [Traktor Pro](https://docs.native-instruments.com/online-guides/traktor-pro-manual/en/traktor-overview.html#crossfade-controls) | How does a performer mix two decks while auditioning one separately? |
| [Monitor Mix](examples/monitor-mix/DESIGN.md) | [FL Studio Mixer](https://www.image-line.com/fl-studio-learning/fl-studio-online-manual/html/mixer.htm) | Where can a live signal still be measured after a send is muted? |
| [Cut Room](examples/cut-room/DESIGN.md) | [Final Cut Pro Precision Editor](https://support.apple.com/guide/final-cut-pro/use-the-precision-editor-verc1fac344/mac) | Which side of a cut is moving, and which frame is held? |
| [Light Table](examples/image-light/DESIGN.md) | [Capture One](https://support.captureone.com/hc/en-us/articles/360008828758-Comparing-images-with-the-Before-After-feature) | How can a photographer compare the same part of an image before and after editing? |
| [Onion View](examples/onion-view/DESIGN.md) | [Toon Boom Harmony](https://docs.toonboom.com/help/harmony-24/advanced/paperless-animation/select-drawings-by-frames-or-drawings-onion-skin.html) | Is the neighbor a different drawing or another frame that holds the same drawing? |
| [Sprite Proof](examples/sprite-proof/DESIGN.md) | [Aseprite](https://aseprite.org/docs/workspace/) | Does the same sprite read at game scale and under pixel inspection? |
| [Subtitle Fit](examples/subtitle-fit/DESIGN.md) | [Subtitle Edit](https://www.nikse.dk/subtitleedit/help#main) | Can an editor tell a selected cue from the caption on the current frame? |
| [Condition Map](examples/condition-map/DESIGN.md) | [Dinspector](https://www.dinspector.com/tutorial/) | How is a written observation tied to a point on the original photograph? |
| [Gauge Bench](examples/gauge-bench/DESIGN.md) | [PC-DMIS](https://docs.hexagonmi.com/pcdmis/2022.2/en/helpcenter/mergedProjects/cmm/tutorial/Select_Additional_Features.htm) | Which feature and contact does the reading describe? |
| [Loom Card](examples/loom-card/DESIGN.md) | [AdaCAD](https://docs.adacad.org/docs/reference/interface/draft_editor#a-editing-tools) | Which tie changes the crossing seen in the cloth? |
| [Room Plan](examples/room-plan/DESIGN.md) | [Sweet Home 3D](https://www.sweethome3d.com/blog/sweet-home-3d-7-2-update/#editing-in-the-3d-view) | Does manipulating furniture update its footprint without moving the camera? |
| [Scene Tree](examples/scene-tree/DESIGN.md) | [Godot Editor](https://docs.godotengine.org/en/stable/tutorials/3d/introduction_to_3d.html) | Does the same object stay selected in the hierarchy, view, and inspector? |
| [Shelf Plan](examples/shelf-plan/DESIGN.md) | [PlanoHero](https://helpdesk.planohero.com/en/article/manual-product-layout-2q79ez/#3-how-to-place-a-product-on-a-shelf) | Where does a proposed object cross the shelf boundary? |
| [Sketch Plane](examples/sketch-plane/DESIGN.md) | [Onshape Part Studio](https://cad.onshape.com/help/Content/PartStudio/features_and_parts_lists.htm) | Can the designer trace a face on the part back to the sketch that defines it? |
| [Tile Course](examples/tile-course/DESIGN.md) | [DomuS3D](https://support.domus3d.com/hc/en-gb/articles/115002432773-Change-the-origin-starting-point-of-the-pattern) | Which pieces become too short when the pattern origin moves? |
| [Connection Board](examples/connection-board/DESIGN.md) | [SBB Mobile](https://www.sbb.ch/en/travel-information/apps/sbb-mobile/functions/single-journey.html) | Can a traveler read the transfer route without losing the rest of the journey? |
| [File Bay](examples/file-bay/DESIGN.md) | [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:source_and_destination#dual_display_mode) | How can an operator distinguish two files with the same name before copying? |
| [Map Layers](examples/map-layers/DESIGN.md) | [ArcGIS Media Map](https://www.esri.com/arcgis-blog/products/arcgis-online/mapping/media-map-swipe) | Can readers compare two sources without moving the map away from their subject? |
| [Orbit TV](examples/orbit-tv/DESIGN.md) | [Sony's Android TV Home](https://services.sony.co.uk/support/en/welcome-to-android-oreo?t=Topic2#apps) | Which row opens an app, and which resumes a film? |
| [Pocket Home](examples/pocket-home/DESIGN.md) | [iPhone Home Screen](https://support.apple.com/guide/iphone/move-apps-and-widgets-on-the-home-screen-iphd2fc8ce30/26/ios/26) | How does moving an icon differ from opening its app? |
| [Cashbook](examples/cashbook/DESIGN.md) | [Xero Find & Match](https://central.xero.com/0/article/Reconcile-a-bank-statement-line-using-Find-Match) | Which reference proves a match between transactions with the same amount? |
| [Cell Book](examples/cell-book/DESIGN.md) | [Excel Trace Precedents](https://support.microsoft.com/en-us/excel/display-the-relationships-between-formulas-and-cells) | Can the editor see the cells behind a result without losing the worksheet? |
| [Cohort Lens](examples/cohort-lens/DESIGN.md) | [Mixpanel Funnels](https://docs.mixpanel.com/docs/reports/funnels/funnels-quickstart) | Can readers compare rates while still seeing how many people they represent? |
| [Receipt Library](examples/receipt-library/DESIGN.md) | [Dext Costs](https://help.dext.com/en/articles/841401-why-was-my-cost-item-marked-as-a-duplicate) | What evidence distinguishes two apparently duplicate receipts? |
| [Service Queue](examples/service-queue/DESIGN.md) | [Intercom Inbox](https://www.intercom.com/help/en/articles/6516006-inbox-search-and-filter) | What does an operator need to see before claiming the selected case? |
| [Split Clock](examples/split-clock/DESIGN.md) | [Swimcloud Race Analysis](https://support.swimcloud.com/hc/en-us/articles/360008864433-How-to-Analyze-Your-Race) | How does the latest split relate to cumulative race time? |
| [Fold Proof](examples/fold-proof/DESIGN.md) | [Prinect Signa Station](https://onlinehelp.prinect-lounge.com/Prinect_Signa_Station/Version2020/en/Prinect/Menus/Menus-18.htm#XREF_49542_Falzbogen_Animation) | Which pages share a physical sheet, and which face each other in the finished piece? |
| [Margin Notes](examples/margin-notes/DESIGN.md) | [Pages Find & Replace](https://support.apple.com/guide/pages/welcome/mac) | Can an editor replace a single occurrence without changing identical text elsewhere? |
| [Take Log](examples/take-log/DESIGN.md) | [ScriptE for iPad](https://www.scriptesystems.com/scripte-s-for-ipad-manual/line-the-script) | Where does recorded coverage start and stop, independently of the editorial choice? |
| [Type Proof](examples/type-proof/DESIGN.md) | [InCopy Copyfitting](https://helpx.adobe.com/incopy/desktop/write-and-edit/add-and-edit-text/copyfitting-text.html) | What text is still in the story but does not appear on the printed page? |
| [Pick Face](examples/pick-face/DESIGN.md) | [Odoo Barcode](https://www.odoo.com/documentation/18.0/applications/inventory_and_mrp/barcode/operations/receipts_deliveries.html#scan-barcodes-for-delivery-orders) | How is a source verified before the worker moves the quantity? |
| [Seat Plan](examples/seat-plan/DESIGN.md) | [SeatMe](https://www.imediainc.com/seatme/) | Can a visitor inspect an actual seat view without selecting or reserving the seat? |
| [Table Book](examples/table-book/DESIGN.md) | [Resy OS](https://helpdesk.resy.com/en_us/how-to-manage-your-waitlist:-adding-messaging-and-seating-guests-BJHGGvmId) | Can a host try a table for a named party before seating them? |

## Component rationale for a live mixer

![Music's mute button is latched. The send line below it breaks while the left and right input rails still show signal.](../assets/studies/mixer.webp)

The mixer is for operators who know the channel names and adjust gain and sends repeatedly while monitoring a live mix. Give comparisons between neighboring channels priority over instructions for initial routing setup. For handoff, capture the focused control, active input, and stopped send in one frame. Check whether a practiced operator can predict what pressing **M** does without reading the caption.

**Metered fader.** Keep the input rails and the gain position mark visible during monitoring. Brighten the mark on hover or keyboard focus. While the operator drags, the opaque cap obscures the parts of both rails it crosses. Keep the hit area as wide as the meters and fader together in every state. The rails report the signal before the fader, so neither gain nor mute changes the input reading.

**Mute and send.** Label the mute button **M**. Draw a continuous line below the button when the signal can pass. Break the line before the output when the channel is muted. Check that both states remain distinct without color. Expose the button's name and pressed state to assistive technology.

**Channel selection.** Put the name at the start of each strip. Do not select a channel on focus alone. When the operator moves a fader, select its channel and update the send meter. Show exact gain and input peak when the operator approaches with the pointer, taps, or moves keyboard focus to the control. Do not keep those numbers visible on every strip.

**Compact layout.** Keep each strip's name, meter, fader, **M** button, and route together. At narrow widths, wrap whole strips into a second bank. Mute another channel and check that the line breaks on that channel's strip.

Use an [official platform example](catalog.md) or a crop of the mixer to illustrate the rationale. For handoff, trace one component from its specification to the implementation and test one alternate state. If the implementation and document differ, report the difference and propose which one should change.

## Capture a visual decision that another team can reproduce

If a selected channel's last peak clipped, specify the background, clip warning, and focus indicator together. Put the [light and dark comparison](../visual-design/color.md) beside the component rationale. Map its values to the corresponding tokens. Keep contrast measurements, fault injection, rules for gaps in graphs, and the focus sequence in the evaluation material. Link to those checks from the specification so the reader can reproduce the result.
