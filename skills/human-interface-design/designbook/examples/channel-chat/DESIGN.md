---
version: alpha
name: Night Relay
description: Layered conversation panes with separate cues for navigation, unread work, and live voice.
colors:
  primary: '#5865f2'
  on-primary: '#ffffff'
  rail: '#1b1b1e'
  sidebar: '#222225'
  chat: '#29292d'
  raised: '#303035'
  composer: '#323237'
  ink: '#e0e0e4'
  strong: '#f1f1f3'
  muted: '#a5a5af'
  icon: '#b5b5be'
  selected: '#ffffff14'
  badge: '#d73c50'
  unread-label: '#cd3c50'
  voice-stage: '#111113'
  connected: '#79dda6'
  share-preview: '#141418'
typography:
  ui:
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif'
    fontSize: 15px
    lineHeight: 1.44
  conversation-heading:
    fontSize: 16px
    fontWeight: 675
  channel-row:
    fontSize: 14px
    fontWeight: 540
  message:
    fontSize: 16px
    lineHeight: 1.43
  message-time:
    fontSize: 11px
    fontWeight: 520
rounded:
  navigation-row: 5px
  icon-control: 6px
  composer: 13px
  inbox: 9px
  server: 14px
spacing:
  server-rail: 72px
  channel-pane: 242px
  message-column-gap: 13px
  compact-message-column-gap: 10px
components:
  server-rail:
    backgroundColor: '{colors.rail}'
  icon-control:
    textColor: '{colors.icon}'
    rounded: '{rounded.icon-control}'
  selected-channel:
    backgroundColor: '{colors.selected}'
  unread-divider-label:
    backgroundColor: '{colors.unread-label}'
    textColor: '{colors.on-primary}'
  voice-stage:
    backgroundColor: '{colors.voice-stage}'
  connection-label:
    textColor: '{colors.connected}'
  share-preview:
    backgroundColor: '{colors.share-preview}'
  room:
    backgroundColor: '{colors.chat}'
    textColor: '{colors.ink}'
    typography: '{typography.message}'
  channel-row:
    backgroundColor: '{colors.sidebar}'
    textColor: '{colors.muted}'
    rounded: '{rounded.navigation-row}'
    typography: '{typography.channel-row}'
  composer:
    backgroundColor: '{colors.composer}'
    textColor: '{colors.strong}'
    rounded: '{rounded.composer}'
  mention-count:
    backgroundColor: '{colors.badge}'
    textColor: '{colors.on-primary}'
  inbox:
    backgroundColor: '{colors.raised}'
    textColor: '{colors.ink}'
    rounded: '{rounded.inbox}'
---

# Channel Chat: Night Relay

## Overview

[Channel Chat](experience/index.html) models voice and screen sharing with local samples. In the Interface Studio Launcher, choose **Chat App**. The chat follows Pearl’s appearance by default. In **Appearance**, choose a fixed theme or sync with the computer to override Pearl. Choose **Pearl** to follow it again.

Use the server rail to choose a community and the channel list to choose a room. The room and each thread have separate composers. The account panel continues to show an active voice connection after you switch to text. Open Inbox to review unread conversations and mentions without changing the active conversation. Inbox does not indicate a voice connection.

## Room and thread drafts

Keep the channel tree, unread boundary, and separate room and thread drafts in `experience/chat.js` and `experience/chat.css`. At 390 px, return from the thread to the channel with Back.

Link the channel mention to the proof in **press-room**. Check access before showing the image. Compare each thread's latest reply before opening the discussion. Mark unsent drafts in navigation, separate from mentions. Use the composer edge to show which destination has keyboard focus.

## Colors

The tokens above describe Dark. In both appearances the server rail is darkest and the reading pane is lightest. In Light, gray controls and dark text stand out against white messages. Keep timestamps quieter than messages and unread channels stronger than their neighbors. The voice stage and shared images keep their own colors. `@experience/preferences.css` also defines Ash, Onyx, higher contrast, and density overrides.

`.rail-button.selected::before` has a long marker. `.rail-button.unread::before` has a short one. The selected `.location` has a fill, while `.location.unread` uses a small left marker and stronger text. Red supports counts and the timeline's unread boundary, not selection. The text label and connection icon in `#voice-status` use green. An inset 2px `#aeb7ff` outline identifies keyboard focus in chat. Voice controls use `#aeb9ff` instead. Both outlines differ from the `#ffffff13` pane and composer borders.

## Typography

Use the platform sans stack to keep navigation and conversation in the same family. The room and thread titles use 16px. Default message text uses 16px from `#app .message-text` in `@experience/preferences.css`, with 1.43 line height from `@experience/chat.css`. Sender names are heavier than the text. Timestamps are muted at 11px. `.thread-heading span` is an 11px source-channel label. Keep it under the thread name so the user can see where the reply will go.

## Layout

The wide shell uses a 72px server rail and a 242px default channel pane. Drag the divider to resize the channel pane. The center holds the channel timeline and composer. On a wide layout, a thread opened from a message can sit beside the channel at `clamp(340px,38%,460px)`. A thread opened from the sidebar uses `data-mode="solo"` in `@experience/chat.js` and replaces the channel even at wide widths. The account panel stays below both left panes. During sharing, `.ss-pip` floats at the lower right of the text workspace, and the connection strip stays on the left.

At 1100px and 865px, the side panes narrow. At 740px and below, navigation opens over one conversation pane. A thread replaces the channel in that pane and keeps its title and source channel beside its composer. Inbox spans the shell with a 5px margin on either side. The compact preview is at most 184px wide. Use the thread heading, Back, and the composer label to distinguish a thread draft from the channel draft. See `@experience/chat.css` and `@experience/server-spaces.css` for the compact layout.

## Elevation & Depth

Adjacent panes use fill and fine borders rather than stacked shadows. `.inbox`, `.message-menu`, and `.ss-pip` use shadows because each overlaps the current task. The voice work area uses a darker field behind participant tiles. Keep the share preview distinct from a message attachment; the close control stops sharing, not voice.

## Shapes

Server targets are 44px square with 14px corners. The channel row uses 5px corners, the icon target 6px, and the composer 13px. The message avatar is 40px wide and 34px in the compact timeline. Keep the short unread marker, long server-selection marker, and numeric badge distinguishable by shape and position.

## Motion & Micro-interaction

The server rail, room, thread, and Inbox change state without transitions. Message tools appear on hover or focus and stay visible on touch-like inputs. Show voice connection state and the source name rather than using a repeating animation.

`@experience/personal-catalog.css` animates the optional profile preview with `pc-profile-effect` at 1950ms ease-out. Either the system or the in-app reduced-motion preference disables that animation. When the in-app setting is enabled, `@experience/preferences.css` shortens CSS animation and transition durations to 0.001ms and removes smooth scrolling. On a visible page, `@experience/local-share.js` advances the sample every 2100ms. Either reduced-motion preference slows it to every 4200ms without stopping it. As the sample advances, it shows which picture is being shared. Its progression is separate from navigation and voice-connection state.

## Voice & Content Strategy

Name the destination in the composer and the source under the thread title. Display **Voice Connected** with the connected room and server. Label the shared picture as a local preview. Use the distinct control names **Stop screen share preview** and **Disconnect**. Use explicit read-only or unavailable explanations where a permission prevents writing or speaking.

## Components

- **Server rail and channels.** `.rail-button` and `.location` in `@experience/chat.css` use distinct shapes for selection and unread work. `.thread-row` uses indentation and a branch rule. A badge or unread line is not a navigation marker.
- **Text and thread.** `.room-bar`, `.thread-bar`, `.thread-pane`, and `.compose` in `@experience/chat.css` keep the destination close to the draft. Use the parent channel label inside a thread and keep channel and thread composers separate.
- **Unread Inbox.** `@experience/index.html#inbox` contains the tabs and their shared panel. `.inbox-tab[aria-selected="true"]` has an underline. `.unread-divider` has a **NEW** label in the timeline. The closed Inbox uses the `.has-unreads` dot and keeps **Inbox** as its accessible name. Inbox and its **Unreads** tab give the unread message total in their accessible descriptions. A server with unread messages gives separate message and mention counts in its accessible description.
- **Voice and share.** `@experience/index.html#connected-preview` renders the local preview. `#voice-status`, `.ss-voice`, and `.ss-pip` in `@experience/server-spaces.css` separate persistent connection, the voice stage, and the floating preview. When only the share stops, keep the same room and return focus and the caret to the unsent draft.

## Do's and Don'ts

- Keep names, source paths, counts, and the selected row legible together. Do not make every active or unread cue the same bright fill.
- Keep voice status with the account and the shared picture with its own close control. Do not make text navigation or closing the preview disconnect the user.
- At wide and narrow widths, check the thread destination, then return to the previous unsent channel message. Check focus independently of destination and unread cues.
