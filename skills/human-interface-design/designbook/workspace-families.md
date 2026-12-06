# Application families in Interface Studio

Open [Interface Studio](examples/index.html) from a local checkout. Each study opens in a window in the same shell. Choose a study by what the operator changes, what they need to see during the change, and when the change takes effect. The Launcher groups studies under **Edit and compose**, **Navigate and operate**, and **Measure and reconcile**. The groups below describe what to compare while you work.

## Edit an object in context

### CAD · Sketch plane

In [Sketch plane](examples/index.html#app=sketch-plane), use **Solid** to section the same part at 15 mm, 74 mm, and 0 mm. Expect a closed contour at 15 mm, no intersection at 74 mm, and a different contour at 0 mm. Use the closed section to make a plane in **Surface**. Undo the plane creation and check that the source solid stays in place. In **Visualize**, change the projection and then the light direction. Only the second change should alter the lighting. Compare the workspace structure with [Autodesk AutoCAD](https://help.autodesk.com/cloudhelp/2027/ENU/AutoCAD-GettingStarted/files/GUID-5B6347C1-B458-4336-AB2A-C16AF161B755.htm).

### Interior simulator · Room plan

In [Room plan](examples/index.html#app=room-plan), open **Maple duplex** and add camera points on the ground floor and mezzanine. Hide the mezzanine. Compare **Current** and **All**: the camera points remain saved, but the view includes different floors. Undo the visibility change to recover the mezzanine. When placing furniture, compare the selection in the plan, furniture list, and 3D view. The camera is not part of the furniture edit history.

### Image editor · Light table

In [Light table](examples/index.html#app=image-light), place the comparison divider at 58%. Change exposure from +0.35 to +2.00, then undo. The original pixels do not change. Undo restores the developed pixels without moving the divider. Add an adjustment layer and paint a mask. Open a different variant and return to the first mask to continue editing. Use the mask to control the adjustment and the divider to compare the result.

### Game editor · Scene tree

In [Scene tree](examples/index.html#app=scene-tree), orbit the 3D camera, select the gate, and run the scene. Follow the path until the gate blocks it. Change the gate's X position, then follow the same path to **Arrival**. Undo the move. The gate returns without moving the camera. On the animation timeline, try changing the **SupplyCrate** key at two seconds and scrubbing back to one second. The preview moves the crate, but stopping restores the saved position.

## Work against time

### Music production · Beat grid

In [Beat grid](examples/index.html#app=beat-grid), comp a middle section of the Shaker waveform from **Take 2**. The rest still plays **Take 3**. Cancel a second selection with Escape, then undo the first comp edit. Compare track and region automation: track automation stays at song positions, while region automation follows its region. Pan changes affect playback and the exported WAV, so compare the actual audio as well as the track controls.

### Video editor · Cut room

In [Cut room](examples/index.html#app=cut-room), preview and import **River Approach** on the **Media** page. Mark source frames 20 through 43. Switch to **Edit** and insert the marked range at frame 28 in **Short Promo**. The source marks remain, and the timeline now contains linked V1 and A1 clips. In **Last Service**, roll the cut between **Signal Deck** and **Platform**. Compare both boundary frames and confirm that the next cut and total duration stay put. Stage an Inspector zoom, visit **Media**, then return to apply or cancel the zoom without losing the roll. The reference is [DaVinci Resolve](https://www.blackmagicdesign.com/products/davinciresolve), not its native codecs or hardware controls.

### DJ workstation · Mix booth

In [Mix booth](examples/index.html#app=mix-booth), play the same track at +16% with **Key Lock** off and on. Record **Master** in both states and compare the WAVs: the tempo stays fast, but the lock restores the pitch. Route A to Master and B to **Cue**, then try a Hotcue. Check that B stays available for audition as the Master position changes. The browser study does not establish routing to physical deck hardware.

### Broadcast production · Cue desk

In [Cue desk](examples/index.html#app=cue-desk), start a recording with **Studio Wide** in Program. Mute **Mic**, put **Field Notes** in Preview, then use **Cut**. The recording should contain the initial mic, a silent interval during preview, and the Field Notes audio after the cut. While editing **Sponsor Lower Third**, visit **Multiview** and stage another scene. Return to the same draft. Staging a scene or changing a draft does not put it on air.

### Audio monitoring · Monitor mix

In [Monitor mix](examples/index.html#app=monitor-mix), audition **Night Drive** and place it on **Fills**. Type `12` for the start in beats, but do not commit it. Visit **Mixer** to check **Speech**, then return. Check that the field still shows `12` and the committed position is still zero beats. In the Mixer, stop only **Music**'s **Broadcast** send while the song plays. Music still reaches Master and Speech still reaches Broadcast. Restore the Music send with the keyboard. Compare that per-channel decision with what you hear in the Broadcast WAV.

## Read and transform records

### Text editor · Margin notes

In [Margin notes](examples/index.html#app=margin-notes), use **Find** to target the second `Rain` and replace it with `Drift`. Check the first `Rain`, then undo and return to the matching text on page 2. At a narrow width, turn on change tracking and visit the contents, Find, and Document controls. Return to the same page, zoom, and inspector input. A matching string is not a reason to replace every occurrence.

### File manager · File bay

In [File bay](examples/index.html#app=file-bay), compare `Mix.wav` in **Project** and **Delivery** using the path and preview duration. Try copying the Project file into Delivery and choose **Stop** at the same-name conflict. Repeat using **Copy As** and the name `Bridge Revision.wav`. Compare the new six-second copy with Delivery's five-second original, then undo the copy. Use a separate tab to search and inspect a file without changing the copy source in the first tab.

### Data analyzer · Cohort lens

In [Cohort lens](examples/index.html#app=cohort-lens), compare **Organic** with **Email** at the purchase stage. Organic has 60 completions, 75% from the previous stage, and 50% overall. Email has two completions and 50% by either measure. Select Organic's drop-off just before purchase and choose **View Replays**. Only the 15 matching records appear. Go back to the selected bar and the same control. The denominator and the selected funnel step determine which records the operator sees.

### Spreadsheet · Cell book

In [Cell book](examples/index.html#app=cell-book), open **Workshop Estimate** and type `90` in C7. Narrow the window before pressing Enter. The draft stays in the editor and the total stays at $1,982.50. Commit it to see $1,997.50. Select the total formula, trace its precedents twice, and remove one level at a time. The arrows change, but the selected formula and total do not.

## Navigate and reconcile

### TV launcher · Orbit TV

In [Orbit TV](examples/index.html#app=orbit-tv), use the arrow keys to reach **Folio**. Open it, then press Escape to return focus to its card. Open **Pelagic** in **Watch Next**, play a little further, and leave. Reopen that card and check that playback resumes. In settings, hide the **Local Video** recommendation row. The Local Video app, Bracken, and Watch Next stay available. Compare the remote focus behavior with the [Android TV navigation guide](https://developer.android.com/design/ui/tv/guides/foundations/navigation-on-tv).

### Financial tracker · Cashbook

In [Cashbook](examples/index.html#app=cashbook), compare settlement references `SET-4827` and `SET-4831` before using **Find & Match**. A match of 800 leaves 448 unmatched. Add the second amount to reach zero before reconciling. Only the matched statement line disappears. Use **Options** to undo the reconciliation and verify that neither underlying record was deleted. The balances are local examples, not bank data.

### SaaS operations · Service queue

In [Service queue](examples/index.html#app=service-queue), search across inboxes for the shared subject on **Orbit SU-4173** and **Acme SU-4162**. Compare their Open and Waiting states before editing Orbit's internal comment. Visit the knowledge base and return to the same conversation and draft. Then compare a timed waiting ticket with one set to wait indefinitely. The timer applies to a ticket, not the assignee or either draft. No email leaves the example.

## Keep work open across views

### Discord Desktop · Channel Chat

In [Channel Chat](examples/index.html#app=channel-chat), join **Lounge**. Choose **Share Your Screen**, select **Proof board** under **Applications**, and choose **Start local preview**. Switch channels inside the app and type a draft in **#workbench**. The share progresses from preparing the paper to printing ochre. Use **Stop screen share preview** in the chat. The call continues and focus returns to the same draft. **Deafen** silences what you hear without ending the call. In **Stage**, raising a hand requests permission to speak. Compare [Discord's screen sharing guide](https://support.discord.com/hc/en-us/articles/360040816151-Go-Live-and-Screen-Share) and its [Stage channels guide](https://support.discord.com/hc/en-us/articles/1500005513722-Stage-Channels-FAQ). The example uses bundled audio and share content, not your microphone, desktop, or a Discord server.

### Xcode · Project Workspace

In [Project Workspace](examples/index.html#app=project-workspace), use **Jump to Symbol** in the Jump Bar to open `loadSavedWalks`. Make an unsaved edit, visit another symbol, then choose **Go Back**. In **Find in Workspace**, search for `loadSnapshot` and use the result's **Open in New Tab** action. Return to the original tab and check that the draft, cursor, and scroll position are as you left them.

In **Workspace Commands**, choose **Product › Archive**, then **Validate App**. Follow the mismatch to `Configuration/Release.xcconfig` with **Open Release Configuration**. Change only the deployment target value from `17.0` to `18.0`. Archive again and validate the new record. Check that the old archive remains unchanged. The example validates a local rule. It does not build, sign, or distribute an Xcode project.

### Visual Studio Code · Editor Workspace

In [Editor Workspace](examples/index.html#app=editor-workspace), edit `src/map/overlay.js` and leave it unsaved. Choose **Split Editor**. In the second group, use **Quick Open** to open `src/ui/status.js`. Return to the first group and check the draft and selection. Use **Detach Group**, **Hide Detached Group**, and **View: Show Detached Group** before choosing **Reattach to Grid**. Both views of a document share its text, but each has its own tabs and position. A detached group stays inside the browser example. Compare the [VS Code layout guide](https://code.visualstudio.com/docs/configure/custom-layout).

## Resume work from Mobile Home

Pocket Home is integrated into the [shared Studio shell](examples/index.html), not a separate app. Narrow the browser to phone width. Choose **Edit Home**, move an app between the grid and the four-slot Dock, and press Escape to cancel. Repeat the move and choose **Done**. Use the Dock to open the actual app. The desktop Shelf order does not change.

In File bay, start a **Copy As** draft and select part of the name. Return to **Home**, then resume the window from the Dock or **Running**. Type without selecting the name again. Widen the window and finish the copy. The shell reuses the existing app window instead of opening another one. See the [Mobile Shell visual specification](examples/mobile-shell/DESIGN.md). Browser checks do not establish native iPhone gesture or screen reader behavior.

For the other task families, see the [industry exercises](industry-studio.md). To trace which code owns the state that survives a view switch, start with the [source-reading examples](design-md.md#trace-a-control-through-the-source).
