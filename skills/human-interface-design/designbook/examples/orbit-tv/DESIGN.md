---
version: alpha
name: Orbit TV
description: A remote-first TV home with favourite apps, an installed-apps drawer, and local playback.
colors:
  primary: '#F5F3ED'
  muted: '#C7C9C7'
  drawer: '#303137'
  work: '#101313'
  focus: '#FFFFFF'
  apps: '#B34438'
  play-next: '#326781'
  bracken: '#D5A84E'
  bracken-ink: '#302819'
  folio: '#A7C6B3'
  folio-ink: '#17372A'
  interval: '#ECE6D4'
  interval-ink: '#333942'
  raster: '#547398'
  command: '#454B4C'
  command-focused: '#F0EEE5'
  command-focused-ink: '#232727'
typography:
  heading-wide:
    fontFamily: system-ui
    fontSize: 68px
    fontWeight: 520
    lineHeight: 1.3
    letterSpacing: '-0.05em'
  heading-narrow:
    fontFamily: system-ui
    fontSize: 30px
    fontWeight: 520
    lineHeight: 1.3
    letterSpacing: '-0.05em'
  caption-narrow:
    fontFamily: system-ui
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.25
rounded:
  tile: 4px
spacing:
  command-height: 44px
  minimum-home-strip: 70px
  focus-offset: 3px
  shelf-gap-narrow: 12px
components:
  screen:
    backgroundColor: '{colors.work}'
    textColor: '{colors.primary}'
  drawer:
    backgroundColor: '{colors.drawer}'
    textColor: '{colors.primary}'
    typography: '{typography.heading-wide}'
  drawer-narrow:
    backgroundColor: '{colors.drawer}'
    textColor: '{colors.primary}'
    typography: '{typography.heading-narrow}'
  apps-entrance:
    backgroundColor: '{colors.apps}'
    textColor: '{colors.focus}'
  play-next-badge:
    backgroundColor: '{colors.play-next}'
    textColor: '{colors.focus}'
  bracken-tile:
    backgroundColor: '{colors.bracken}'
    textColor: '{colors.bracken-ink}'
    rounded: '{rounded.tile}'
  folio-tile:
    backgroundColor: '{colors.folio}'
    textColor: '{colors.folio-ink}'
    rounded: '{rounded.tile}'
  interval-tile:
    backgroundColor: '{colors.interval}'
    textColor: '{colors.interval-ink}'
    rounded: '{rounded.tile}'
  raster-tile:
    backgroundColor: '{colors.raster}'
    textColor: '{colors.focus}'
    rounded: '{rounded.tile}'
  command:
    backgroundColor: '{colors.command}'
    textColor: '{colors.focus}'
    rounded: '{rounded.tile}'
    height: '{spacing.command-height}'
  command-focused:
    backgroundColor: '{colors.command-focused}'
    textColor: '{colors.command-focused-ink}'
  secondary-caption:
    textColor: '{colors.muted}'
---

# Orbit TV

## Overview

Use [Orbit TV in Interface Studio](../index.html#app=orbit-tv) to open an app or continue a film. Viewers can use a directional pad, a keyboard, a pointer, or touch. The apps run locally in the study. They do not require an account or a live service.

## Colors

Place Home on a brown-to-charcoal background. Dim Home beside the opaque charcoal Apps drawer. Use the red circle for the Apps entrance and the blue circle for the Play Next shelf label. Give each app tile its own colour and icon. Use a white outline and a caption to identify the focus target without relying on the tile colour.

## Typography

Use system type. Keep app names on the tile and repeat the focused name below the tile. The caption stays at least 14px in the narrow drawer. Show film titles and their remaining time underneath the artwork, without requiring focus.

## Layout

Separate the round Apps entrance from rectangular favourites. Place Play Next above Bracken's film shelf. Both shelves align to the same column as the favourites. Work tiles show films, not installed apps.

Open the Apps drawer on the right. Leave 32% of Home visible at wide widths and at least 70px at 320px. At narrow widths, use two columns in the drawer and horizontal scrolling on Home's shelves. Let the shelves, drawer, and work view scroll within the window. Keep shortcut text available to assistive technology when the window cannot show the visual hint without clipping it.

Pad both ends of each scrolling shelf. Use the same inset for focus scrolling so the enlarged face, white outline, and caption remain visible at either end.

## Elevation & Depth

Home stays visible but inactive behind the drawer. The drawer casts a shadow on the dimmed Home to show which layer owns input. A launched app covers both. Video and photographs use the full width of their work view without stretching the image.

## Shapes

Use circles for the entrance and shelf labels. Use 16:9 rectangles with 4px corners for tiles. Focus enlarges the tile face by 5.5% and adds a 3px outline with a 3px gap. It does not shift neighbours. A held press darkens the face. A pointer hover uses a dashed outline, not the focus treatment.

## Motion & Micro-interaction

The drawer moves for 180ms with ease-out and only accepts input while open. The tile face lifts in 120ms with ease. Reduced motion removes both transitions. Arrow keys move the focus and scroll the target into view without opening it. Enter or Space activates the same focused target on release. Directional keys, Escape, focus loss, and window deactivation cancel an unfinished press. Click or tap opens the pressed tile on a valid release.

Escape and **Back** use the app's own route stack. They return to the same key and scroll position where the target still fits. If a completed film disappears from Play Next, return to the nearest remaining card or the Apps entrance. No internal route changes the page address or browser history.

Switching windows or minimizing pauses a playing film and records its position. Reenter the work area to reach the same focused control. Returning does not restart playback or take focus from the shell. App routes, gallery position, countdown, display pattern, and saved playback positions live in the mounted window. Closing or reloading the window starts a fresh session with the two sample resume positions.

## Voice & Content Strategy

Use **Apps** for installed apps and **Play Next** for unfinished films. A direct film card starts at the beginning. A Play Next card opens the film at its saved position. Label the two illustrated clips as animated studies.

## Components

**App tile.** The icon and name identify the destination at rest. The focus ring and caption identify what will open. Bracken opens a film library. Folio lets viewers move between photographs and zoom. Interval starts or pauses a countdown. Raster switches between colour bars and a grayscale step pattern.

**Play Next card.** A progress line and seconds remaining report the actual position. Update a returning film in place if it was already present. Insert a newly watched film at the beginning. Remove completed films.

**Player.** Show real local video. Provide play, pause, replay, and a five-second forward skip. Display time from the video element, not an independent timer.

## Do's and Don'ts

Keep Home, the Apps drawer, and the launched app distinct. Do not treat a focus move as an activation. Do not reuse the previous programme guide or third-party product artwork.
