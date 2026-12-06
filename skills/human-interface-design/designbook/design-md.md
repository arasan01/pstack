# Working with DESIGN.md

## Format and scope

Use the [Google DESIGN.md format specification](https://github.com/google-labs-code/design.md/blob/main/docs/spec.md) to describe a product's visual identity for another designer or agent. Declare reusable token values. Screenshots and UX decisions are references, not token definitions. Keep acceptance tests and interaction histories in the walkthrough. Link to them where they explain a component.

If the project already has a `DESIGN.md`, read the sections for the target screen before editing the screen. Check the tokens, component states, and platform decisions against the implementation.

When an image supports a rule, include the smallest capture that shows what the reader needs to notice and say how to check it. Use matched captures for changes in state, input, or layout. Credit product captures and identify original studies. Find examples in the [illustrated catalog](catalog.md).

## Read, author and verify

1. Identify the product and theme the file describes. Read the YAML in the front matter and in any blocks between sections. Each top-level schema key can appear only once in the document. Trace references such as `{colors.primary}` to their declared values.
2. Use values from the implementation or an approved design. Declare colors, typography, spacing, corners, and component properties with their schema types. Use the format version selected by the project. The studio specifications declare `version: alpha`. If you are converting a prose file, use its documented values as evidence.
3. Write the applicable level-two sections in specification order. The current order is Overview, Colors, Typography, Layout, Elevation & Depth, Shapes, Motion & Micro-interaction, Voice & Content Strategy, Components, and Do's and Don'ts. Omit sections that do not apply. Explain where and when to use each design choice.
4. Run the official checker on the actual file: `npx @google/design.md lint path/to/DESIGN.md`. Read both warnings and errors. Missing YAML may produce a warning rather than a failure. If the file declares tokens, run `npx @google/design.md export --format dtcg path/to/DESIGN.md`. Inspect the exported values and aliases.
5. Compare the exported roles to the rendered component in its normal and alternate states. Check text at its actual size, color pairs as they appear together, and spacing in the intended layout. Report the tool version, checker findings, and visual differences separately. Passing token checks does not verify the rendered design.

## Study specifications

Each of the 37 apps in [Interface Studio](examples/index.html) has a visual specification. The [Mobile Shell specification](examples/mobile-shell/DESIGN.md) is separate. It covers the shared Home, Dock, and window handoff. Pocket Home is part of the shell.

The Launcher and Home use names that describe the work, such as **Video Editor** and **Chat App**. The specifications below retain the study names used in the source, such as **Cut room** and **Channel Chat**.

The specification describes the local design. The product reference shows comparable work. It does not attest to native parity. Some visual themes adapt references from [Oh My Design](https://github.com/kwakseongjae/oh-my-design). For the local controls, use the [application family guide](workspace-families.md) and [industry exercises](industry-studio.md).

| Study specification | Product reference | Design question |
| --- | --- | --- |
| [Beat grid](examples/beat-grid/DESIGN.md) | [Logic Pro comping](https://support.apple.com/guide/logicpro/create-and-save-comps-lgcpb193382e/13.0/mac/27) | Which range uses a different take, and what stays on the original take? |
| [Cue desk](examples/cue-desk/DESIGN.md) | [OBS Studio Mode](https://obsproject.com/kb/obs-studio-overview) | How does the operator prepare a source without sending it to air? |
| [Mix booth](examples/mix-booth/DESIGN.md) | [Traktor Pro](https://docs.native-instruments.com/online-guides/traktor-pro-manual/en/traktor-overview.html#crossfade-controls) | How does a performer mix two decks while auditioning one separately? |
| [Monitor mix](examples/monitor-mix/DESIGN.md) | [FL Studio Mixer](https://www.image-line.com/fl-studio-learning/fl-studio-online-manual/html/mixer.htm) | Where can a live signal still be measured after a send is muted? |
| [Cut room](examples/cut-room/DESIGN.md) | [DaVinci Resolve](https://www.blackmagicdesign.com/products/davinciresolve) | Which source frames move during a roll, and which timeline boundaries stay fixed? |
| [Light table](examples/image-light/DESIGN.md) | [Capture One](https://support.captureone.com/hc/en-us/articles/360008828758-Comparing-images-with-the-Before-After-feature) | How can a photographer compare the same part of an image before and after editing? |
| [Onion view](examples/onion-view/DESIGN.md) | [Toon Boom Harmony](https://docs.toonboom.com/help/harmony-24/advanced/paperless-animation/select-drawings-by-frames-or-drawings-onion-skin.html) | Is the neighbor a different drawing or another frame that holds the same drawing? |
| [Sprite proof](examples/sprite-proof/DESIGN.md) | [Aseprite](https://aseprite.org/docs/workspace/) | Does the same sprite read at game scale and under pixel inspection? |
| [Subtitle fit](examples/subtitle-fit/DESIGN.md) | [Subtitle Edit](https://www.nikse.dk/subtitleedit/help#main) | Can an editor tell a selected cue from the caption on the current frame? |
| [Condition map](examples/condition-map/DESIGN.md) | [Articheck 3.0](https://www.articheck.com/learn/introducing-articheck-3-0/) | How does a submitted report preserve which observation belongs to which image and version? |
| [Gauge bench](examples/gauge-bench/DESIGN.md) | [PC-DMIS](https://docs.hexagonmi.com/pcdmis/2022.2/en/helpcenter/mergedProjects/cmm/tutorial/Select_Additional_Features.htm) | Which feature and contact does the reading describe? |
| [Loom card](examples/loom-card/DESIGN.md) | [AutoCAD drafting and annotation](https://help.autodesk.com/cloudhelp/2027/ENU/AutoCAD-GettingStarted/files/GUID-5B6347C1-B458-4336-AB2A-C16AF161B755.htm) | Can you edit an instance spacing without changing the shared motif? |
| [Room plan](examples/room-plan/DESIGN.md) | [Sweet Home 3D](https://www.sweethome3d.com/blog/sweet-home-3d-7-2-update/#editing-in-the-3d-view) | Does manipulating furniture update its footprint without moving the camera? |
| [Scene tree](examples/scene-tree/DESIGN.md) | [Godot Editor](https://docs.godotengine.org/en/stable/tutorials/3d/introduction_to_3d.html) | Does the same object stay selected in the hierarchy, view, and inspector? |
| [Shelf plan](examples/shelf-plan/DESIGN.md) | [PlanoHero planogram handoff](https://helpdesk.planohero.com/en/article/how-to-send-a-planogram-for-execution-quiqn/) | Does the handed-off shelf plan keep its revision when the draft changes? |
| [Sketch plane](examples/sketch-plane/DESIGN.md) | [AutoCAD 3D modeling](https://help.autodesk.com/cloudhelp/2027/ENU/AutoCAD-GettingStarted/files/GUID-5B6347C1-B458-4336-AB2A-C16AF161B755.htm) | How can someone distinguish the solid, a section through it, and the camera projection? |
| [Tile course](examples/tile-course/DESIGN.md) | [ViSoft Tile Region](https://faq.visoft.de/docs/tile-region-optimize-tiling/) | Which pieces become too short when the pattern origin moves? |
| [Connection board](examples/connection-board/DESIGN.md) | [SBB Mobile](https://www.sbb.ch/en/travel-information/apps/sbb-mobile/functions/single-journey.html) | Can a traveler read the transfer route without losing the rest of the journey? |
| [File bay](examples/file-bay/DESIGN.md) | [Finder file organization and views](https://support.apple.com/guide/mac-help/organize-your-files-in-the-finder-mchlp2605/26/mac/26) | How can an operator distinguish two files with the same name before copying? |
| [Map layers](examples/map-layers/DESIGN.md) | [ArcGIS Media Map](https://www.esri.com/arcgis-blog/products/arcgis-online/mapping/media-map-swipe) | Can readers compare two sources without moving the map away from their subject? |
| [Orbit TV](examples/orbit-tv/DESIGN.md) | [Projectivy Launcher](https://www.flatpanelshd.com/guide.php?id=1754640308&subaction=showfull) | Which row opens an app, and which resumes a film? |
| [Cashbook](examples/cashbook/DESIGN.md) | [Xero Find & Match](https://central.xero.com/0/article/Reconcile-a-bank-statement-line-using-Find-Match) | Which reference proves a match between transactions with the same amount? |
| [Cell book](examples/cell-book/DESIGN.md) | [Excel Trace Precedents](https://support.microsoft.com/en-us/excel/display-the-relationships-between-formulas-and-cells) | Can the editor see the cells behind a result without losing the worksheet? |
| [Cohort lens](examples/cohort-lens/DESIGN.md) | [Mixpanel Funnels](https://docs.mixpanel.com/docs/reports/funnels/funnels-quickstart) | Can readers compare rates while still seeing how many people they represent? |
| [Receipt library](examples/receipt-library/DESIGN.md) | [Dext Costs](https://help.dext.com/en/articles/841401-why-was-my-cost-item-marked-as-a-duplicate) | What evidence distinguishes two apparently duplicate receipts? |
| [Service queue](examples/service-queue/DESIGN.md) | [Front ticket status and Later](https://help.front.com/en/articles/1300288) | What happens to the conversation and the draft when a waiting ticket becomes open? |
| [Split clock](examples/split-clock/DESIGN.md) | [GoSwim video and lap data](https://www.goswim.tv/lessons/3742-importing-video-and-adding-data) | How does the latest split relate to cumulative race time? |
| [Fold proof](examples/fold-proof/DESIGN.md) | [Prinect Signa Station](https://onlinehelp.prinect-lounge.com/Prinect_Signa_Station/Version2020/en/Prinect/Menus/Menus-18.htm#XREF_49542_Falzbogen_Animation) | Which pages share a physical sheet, and which face each other in the finished piece? |
| [Margin notes](examples/margin-notes/DESIGN.md) | [Pages Find & Replace](https://support.apple.com/guide/pages/welcome/mac) | Can an editor replace a single occurrence without changing identical text elsewhere? |
| [Take log](examples/take-log/DESIGN.md) | [ScriptE for iPad](https://www.scriptesystems.com/scripte-s-for-ipad-manual/line-the-script) | Where does recorded coverage start and stop, independently of the editorial choice? |
| [Type proof](examples/type-proof/DESIGN.md) | [InCopy Copyfitting](https://helpx.adobe.com/incopy/desktop/write-and-edit/add-and-edit-text/copyfitting-text.html) | What text is still in the story but does not appear on the printed page? |
| [Pick face](examples/pick-face/DESIGN.md) | [Warehouse Insight picking](https://insight-works.com/apps/warehouse-insight/warehouse-picking-business-central/) | How does a worker verify the current shelf before moving a quantity? |
| [Seat Plan](examples/seat-plan/DESIGN.md) | [Chicago Symphony Orchestra performance calendar](https://chicagosymphony.org/concerts-tickets/whats-on/) | Can a concertgoer compare two views before explicitly selecting a seat? |
| [Table book](examples/table-book/DESIGN.md) | [Resy OS waitlist](https://helpdesk.resy.com/en_us/how-to-manage-your-waitlist:-adding-messaging-and-seating-guests-BJHGGvmId) | Can a host assign a table before seating the party? |
| [Channel Chat](examples/channel-chat/DESIGN.md) | [Discord voice and screen share](https://support.discord.com/hc/en-us/articles/360040816151-Go-Live-and-Screen-Share) | Can someone stop sharing without leaving the call or losing a text draft? |
| [Project Workspace](examples/project-workspace/DESIGN.md) | [Xcode workspace](https://developer.apple.com/xcode/) | Which context belongs to a tab and which draft belongs to a document? |
| [Editor Workspace](examples/editor-workspace/DESIGN.md) | [VS Code custom layout](https://code.visualstudio.com/docs/configure/custom-layout) | What survives when an editor group moves out of the main workbench and back? |

## Trace a control through the source

Open a study in the Studio. Find its `#app` ID in [the Launcher HTML](examples/index.html) and follow the entry path to the study's HTML. Open the referenced classic JavaScript files in a text editor. Search for the label or the control's `data-*` attribute to find the event handler. Trace which state the handler changes and which function updates the view. Read `DESIGN.md` for the rationale. Use the code to identify what owns the draft, selection, or record.

- **Project Workspace:** Start at [the workspace HTML](examples/project-workspace/index.html). In [`workspace.js`](examples/project-workspace/workspace.js), follow `paneClick` to `openDocument` and `renderPane`. In [`editor-source.js`](examples/project-workspace/editor-source.js), find the `input` and `scroll` listeners. Compare what the document keeps with what the tab restores when you return. See the [Project Workspace visual specification](examples/project-workspace/DESIGN.md).
- **Cut room:** Start at [the Edit and Deliver entry](examples/cut-room/index.html). In [`deliver.js`](examples/cut-room/deliver.js), trace the form's `submit` listener and `renderQueue`. Follow the work into [`project.js`](examples/cut-room/project.js) for project and timeline state and [`renderer.js`](examples/cut-room/renderer.js) for pictures and sound. Compare the queued range with edits made after queuing. See the [Cut room visual specification](examples/cut-room/DESIGN.md).
- **Seat Plan:** Start at [the performance, venue, and cart panels](examples/seat-plan/experience/index.html). In [`venue-workspace.js`](examples/seat-plan/experience/venue-workspace.js), compare `inspect` and `openView` with the explicit selection controls. [`booking-state.js`](examples/seat-plan/experience/booking-state.js) keys selections by performance and seat. [`order.js`](examples/seat-plan/experience/order.js) uses those lines for the rehearsal cart. See the [Seat Plan visual specification](examples/seat-plan/DESIGN.md).
- **Mobile Shell:** In [the shell HTML](examples/index.html), find `edit-home` and `save-home`. Follow the draft and saved placements into `renderLayout` in [`home-layout.js`](examples/studio/home-layout.js). For app handoff, find `studio:resume-work-focus` in the [shared bridge](examples/studio/app-bridge.js). The child restores its own focus. The shell does not write values into the child's editor. See the [Mobile Shell visual specification](examples/mobile-shell/DESIGN.md).

## Component rationale for a live mixer

![Earlier mixer study with a fader over the input rails and a broken Broadcast route](../assets/studies/mixer.webp)

The earlier study put the fader cap over the rails and used a strip button to break the route. That arrangement illustrates how adjacent cues can show where the signal stops. The current [Monitor mix](examples/index.html#app=monitor-mix) uses separate meter and fader zones, a track mute, and a switch for each destination.

**Signal identity.** The **Current** meter shows the selected insert's post-fader peak, before the destination switch. The **Broadcast output** shows the combined output, not the selected channel's contribution. When comparing sources, check the selected insert's meter rather than reading the combined output as that insert's level.

**Track mute and send.** Select Music and toggle **Music to Broadcast send**. Do not press **Mute Music track** for this task. Check that Music still reaches Master and that Speech still reaches Broadcast. A connected send with zero gain has a dashed cable. A disconnected send has no cable.

**Compact layout.** Keep the strips adjacent so their meters can be compared. At narrow widths, check that the inspector moves below the bank without making a destination switch look like it belongs to another track.

For the implementation, search for `data-mx` in [`experience-mixer.js`](examples/monitor-mix/experience/experience-mixer.js). Compare the `mute` and `route` handlers. Follow `toggleRoute` to the selected insert's `sends` state and `portMarkup` to the switch markup. Check each cue against the [Monitor mix visual specification](examples/monitor-mix/DESIGN.md).

For handoff, capture the focused control, the source still playing, and the disconnected destination in one view. If the implementation and document differ, report which cue is absent and which behavior the operator can actually use.

## Capture a visual decision that another team can reproduce

If a selected channel's last peak clipped, specify the background, clip warning, and focus indicator together. Put the [light and dark comparison](../visual-design/color.md) beside the component rationale. Map its values to the corresponding tokens. Keep contrast measurements, fault injection, rules for gaps in graphs, and the focus sequence in the evaluation material. Link to those checks from the specification so the reader can reproduce the result.
