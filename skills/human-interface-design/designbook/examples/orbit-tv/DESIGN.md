---
version: alpha
name: Rowlight
description: Directional TV launcher with app shortcuts, provider channels, and a separate resume row.
colors:
  primary: '#f8f5f5'
  stage: '#222c3a'
  letterbox: '#08090c'
  home: '#263342'
  card-ink: '#fff6e9'
  focus: '#fff2dd'
  control-focus: '#fff5df'
  progress: '#f1c8a1'
  drawer: '#211f2af5'
  drawer-ink: '#eee8ef'
  drawer-focus: '#e7d8fa'
  drawer-focus-ink: '#292035'
typography:
  interface:
    fontFamily: 'Roboto, Arial, sans-serif'
    fontSize: 16px
    lineHeight: 1.2
  row-title:
    fontSize: 26px
  focus-caption:
    fontSize: 21px
    fontWeight: 550
    lineHeight: 26px
  settings-row:
    fontSize: 20px
    fontWeight: 450
    lineHeight: 1.18
rounded:
  card: 13px
  drawer: 30px
  drawer-row: 16px
spacing:
  row-gap: 16px
  tile-gap: 14px
  rail-inset: 75px
components:
  screen:
    backgroundColor: '{colors.stage}'
    textColor: '{colors.primary}'
    typography: '{typography.interface}'
    width: 1280px
    height: 720px
  cover:
    textColor: '{colors.card-ink}'
    rounded: '{rounded.card}'
    width: 240px
    height: 135px
  settings-drawer:
    backgroundColor: '{colors.drawer}'
    textColor: '{colors.drawer-ink}'
    rounded: '{rounded.drawer}'
    width: 404px
  focused-setting:
    backgroundColor: '{colors.drawer-focus}'
    textColor: '{colors.drawer-focus-ink}'
    rounded: '{rounded.drawer-row}'
    typography: '{typography.settings-row}'
---

## Overview

[Orbit TV](full-app/index.html) is a launcher. Each placement has a different action. An app icon opens an installed app, a provider channel entry opens a program, and a **Watch Next** entry resumes a film from its saved position. The browser study uses local fixtures and does not verify behavior on a physical device.

## Colors

Keep window chrome dark so original app and program artwork can carry color. The home wallpaper is visible through a cool dark gradient. Use the warm light focus rim on the active cover, the pale strip for playback progress, and the lavender fill for a focused settings row. Do not tint provider artwork to show focus or use the progress fill on channel programs that do not resume. See `#home`, `.orbit-face`, and `.orbit-progress` in [Home styles](full-app/home.css).

## Typography

Chrome uses the `Roboto`, `Arial`, `sans-serif` stack without a downloaded face. Use 26 px for category labels and a separate 21 px, 550-weight caption below the current card. Program artwork can add its own 23 px Georgia title. Use 20 px text and a smaller value tier for settings. Keep the label **Watch Next** visible when that row has focus; show the program name near the focus rim instead of relying on artwork lettering alone.

## Layout

Fit one 1280 × 720 stage into the available window and center the remaining letterbox. At 640 × 360 it is half scale. At 480 × 640 the stage is 480 × 270. Do not reflow the rows into a handset feed. Control placement stays relative to the stage. TV app cards start at 172 × 97, mobile app cards at 86 × 86, and standard program or resume cards at 240 × 135 logical px. The track uses a 75 px inset and 14 px tile gap. Keep room for the focus rim and caption. See `#screen`, `.orbit-row`, and `.orbit-track` in [Home styles](full-app/home.css).

## Elevation & Depth

On Home, the current button itself has no transform or outline. Its child `.orbit-face` grows to `scale(1.11)` and raises a 2 px `#fff2dd` rim with a box shadow. The soft option uses `#f7d7ae70` with a 16 px blur and 3 px spread around the face. The rim stays when glow is off. Settings dim Home and present an inset 404 px drawer. A focused settings row changes its fill and border. A switch shows its own state inside the focused row. See `.projectivy-panel` and `.projectivy-menu-row:focus` in [settings styles](full-app/settings.css).

## Shapes

Round the cover face by 13 px. Keep the card button's unscaled layout box stable while the face grows. Use 30 px drawer corners and 16 px settings row corners. The focus rim follows the artwork face but does not change the row geometry or playback status.

## Motion & Micro-interaction

Home eases row opacity, cover transform, and cover shadow over 150 ms. Reduced motion disables these transitions and leaves the settled rim, scale, and caption. Chromium's reduced-motion mode reports a zero-duration transition on `.orbit-face`. [Settings styles](full-app/settings.css) also disable the 120 ms switch-thumb transition in reduced motion. Do not autoplay a title because the viewer moved the directional focus.

## Voice & Content Strategy

Name rows by their contents. **TV Apps** contains app shortcuts. A provider name identifies its channel. **Watch Next** identifies the resume entries. Include the saved position in each resume control's name. Keep the settings wording **Programs per channel** distinct from **Programs per app**. Do not use marketing calls to action in the launcher.

## Components

- **Directional focus.** [The shell](full-app/shell.js) routes arrows, Select, and Back through the active layer. [Home](full-app/home.js) keys focus by shelf and item. Up and Down move among rows. Left and Right move among cards. A nominal Chromium replay moved through Bracken, Folio, Music, a Watch Next resume entry, and the Pelagic provider program without using a schedule. Back restores the prior placement or the nearest surviving card.
- **Provider channel.** In `entries()`, the provider supplies its own program list, visibility, and limit. Select opens the selected program through that provider. Changing **Visible** for Local Video does not hide the installed app or remove any saved playhead.
- **Watch Next.** `entries()` reads a separate resume ledger and `activate()` calls the resume command. A film can appear in both rows. The provider channel opens the program through its provider, while Watch Next resumes it. Finishing a film removes only its resume entry.

## Do's and Don'ts

Use dark chrome, original artwork, and a focus caption. Do not import a large hover preview or a streaming sales page. Keep the program channel and resume row off any time-of-day axis. A launcher channel supplies programs, not slots in a schedule.
