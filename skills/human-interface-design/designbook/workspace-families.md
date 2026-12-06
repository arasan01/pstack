# Sixteen application families

Open [Interface Studio](examples/index.html) from a local checkout. Each study opens in an application window. Choose a study by what the user changes, what they need to see during the change, and when the change takes effect.

## Edit an object in context

### CAD · Sketch plane

![H2 is selected on the 3D bracket. The 58 mm horizontal bore pitch matches the 58 mm mating plate.](examples/studio/previews/sketch-plane.webp)

Project both bore centers onto the same scale as the mating plate. Keep the left bore fixed while the width changes. Do not rescale the drawing to fit each new width.

**Try it.** Select the mounting face, then choose **Edit Sketch 01**. Select the 58 mm plate and turn on **Snap**. Open **W 66 mm** and enter `77` in **Requested width**. The predicted width is 75 mm with a horizontal pitch of 58 mm. Press Enter, choose **Part & measure**, and select the H2 bore rim. Orbit the bracket and undo the width change. The camera and plate stay in place. [Open Sketch plane](examples/index.html#app=sketch-plane)

### Interior simulator · Room plan

![While the sofa turns around its fixed pivot in the 3D model, the measured plan shows the overlap and the remaining passage width.](examples/studio/previews/room-plan.webp)

Show overlap on the measured plan, next to the sofa in the 3D model. Keep the other layout's clearance visible. Rotating the sofa changes its footprint; orbiting the room does not.

**Try it.** In layout A, choose **Rotate** and drag the blue arc on the sofa. Watch the passage narrow before it opens fully. Release at 90°, then press **Undo** to return to the original clearance. Switch to layout B and check that its sofa has not moved. [Open Room plan](examples/index.html#app=room-plan)

### Image editor · Light table

![The same rock ridge crosses the divider between the original and the 140% edit. The clipping readouts sit beside the photo.](examples/studio/previews/image-light.webp)

Split view puts both versions of the photograph at the same scale and coordinates. The histogram compares the same source and edit on shared axes.

**Try it.** Select **Cosmic Cliffs**, turn on **Split** and **Clip warning**, and set **Brightness** to 140%. Drag the divider across the photograph. Press **Original** twice. The split and its position return, and brightness stays at 140%. [Open Light table](examples/index.html#app=image-light) · [Capture One's before and after views](https://support.captureone.com/hc/en-us/articles/360008828758-Comparing-images-with-the-Before-After-feature)

### Game editor · Scene tree

![The inspector shows Exit gate's coordinates and distance to the socket while the user drags the X axis in the courtyard.](examples/studio/previews/scene-tree.webp)

The tree, 3D viewport, and Inspector track the same object. The handle on the object changes its position. The control in the upper-right corner changes only the camera. **Top** and **3D** show the same world coordinates.

**Try it.** Select **Exit gate**. Drag its X arrow toward the marked socket, then press Escape. Choose **Align to socket** in the Inspector. Switch to **Top**, select **Player spawn**, then press **Undo**. The gate moves back; Player spawn stays selected at X = 52. [Open Scene tree](examples/index.html#app=scene-tree)

## Work against time

### Music production · Beat grid

![The Hat velocity rises in its step cell. A readout above the cell shows the exact value.](examples/studio/previews/beat-grid.webp)

Each row controls one drum sound over two bars of sixteenth notes. The height of each active step shows its velocity. **Gate** turns a step on or off. **Velocity** changes its strength in the same cell. The playback marker does not cover the height of the step.

**Try it.** Select **Hat** and start the loop. In **Velocity**, drag **Hat 1.1 &** down. Its note plays more quietly on the next pass. The other steps keep their levels. [Open Beat grid](examples/index.html#app=beat-grid) · [Logic Pro's Step Sequencer edit modes](https://support.apple.com/guide/logicpro/use-edit-modes-lgcpf8b9a06c/mac)

### Video editor · Cut room

![In the expanded trim, the outgoing clip's end lies on the same time scale as the incoming clip and attached title.](examples/studio/previews/cut-room.webp)

Open the trim at the existing cut. The left viewer shows the last outgoing source frame; the right viewer shows the first incoming frame. Moving the outgoing end shifts the incoming clip and title on the timeline without changing the first incoming image.

**Try it.** At the Earthrise cut, choose **Trim…**. Drag the upper **OUT** end, or focus it and press the arrow keys. Compare the preview length with the saved length. Press Escape to discard the preview. Make the change again, choose **Apply trim**, and then press **Undo** to restore the saved cut. [Open Cut room](examples/index.html#app=cut-room)

Compare the outgoing and incoming lanes with the [Final Cut Pro Precision Editor](https://support.apple.com/guide/final-cut-pro/use-the-precision-editor-verc1fac344/mac). The local study edits one side of the cut; it does not roll both ends.

### DJ workstation · Mix booth

![The Master crossfader is centered between decks A and B. The separate PFL bus still receives deck B.](examples/studio/previews/mix-booth.webp)

The playing loops supply the deck waveforms. The crossfader blends the **Master** output. **PFL** sends one deck to the separate headphone bus before the crossfader. Under **This device**, choose which of the two buses the browser plays. The study does not route the buses to separate hardware outputs.

**Try it.** Set the crossfader to **A only** and play both decks. Select deck B for **PFL** and choose **PFL** under **This device**. Seek on deck B's waveform. Move the crossfader to **Center**. The Master blend changes while PFL stays on deck B. [Open Mix booth](examples/index.html#app=mix-booth)

### Broadcast production · Cue desk

![Interview is live in Program. Studio wide has returned to Preview, but it is not armed.](examples/studio/previews/cue-desk.webp)

**Program** shows what the audience sees. **Preview** shows a shot without putting it on air. After a take, the previous Program shot returns to Preview for inspection. It must be armed again before it can air.

**Try it.** Select **Interview**, choose **Cut**, and press **Take →**. Interview goes on air, and Studio wide returns to Preview. Press **Arm 01**. Program does not change until you press **Take →** again. [Open Cue desk](examples/index.html#app=cue-desk)

For live audio, open [Monitor mix](examples/index.html#app=monitor-mix) and choose **Play demo**. Unmute Music, then drag its fader by grabbing either meter rail. Press Space on Music's mute button. Music's Broadcast send stops, but its input and held peaks remain visible. The send meter estimates the selected channel's peak, not the level of the whole mix.

## Read and transform records

### Text editor · Margin notes

![The proposed wording sits directly below the second Rain in the document.](examples/studio/previews/margin-notes.webp)

Highlight the exact text the command will replace. Matches with the same wording are separate targets. A replacement must leave the surrounding text intact.

**Try it.** Open **Find**, enter `Rain`, and use **Next match** to select the second occurrence. Enter `Light` in **Replace with**, then choose **Replace**. The first occurrence stays unchanged. **Undo** restores the second occurrence. [Open Margin notes](examples/index.html#app=margin-notes)

### File manager · File bay

![The conflict dialog compares both Mix.wav originals and shows the proposed name GM Review.wav.](examples/studio/previews/file-bay.webp)

Show both folder listings. Compare the same-name file and the source version before copying. Keep the source intact and allow the user to name the new copy.

**Try it.** Select `Mix.wav` in Project, then choose **Copy**. The two originals have different sizes. Enter `MIX.WAV` under **New name in Delivery**. The duplicate is rejected. Enter `GM Review.wav` and choose **Copy with new name**. **Undo** removes that copy without touching either original. [Open File bay](examples/index.html#app=file-bay)

### Data analyzer · Cohort lens

![The June 15–21 table shows a tie on Mobile: Referral is 9 of 36, while Affiliates is 1 of 4.](examples/studio/previews/cohort-lens.webp)

Compare both groups on the same scale. Include the count of signups and the number of visitors so a small group cannot pass for equally strong evidence.

**Try it.** Choose **Conversion rate** and rank by **Mobile**. Select **Referral**, then June 15–21. Referral and Affiliates both show 25.0% on Mobile, but the denominators differ. Clear the channel. The week stays selected, and focus returns to Referral in the table. [Open Cohort lens](examples/index.html#app=cohort-lens)

### Spreadsheet · Cell book

![The editor contains an unsaved quantity. The sheet still shows the saved value and its calculated total.](examples/studio/previews/cell-book.webp)

Distinguish the selected cell, its saved value, the draft value, and the formula that uses it. Show the source address beside its value. Identify the dependent cell by address. A draft must not change the saved total.

**Try it.** Select B2, choose **Edit**, and enter `5`. Choose **Trace** to see how B2 and C2 feed D2. The projected total is $3,095.60, while the committed total is still $3,059.60. Choose **Apply**, select B3, then choose **Undo**. The quantity and total are restored without moving the selection from B3. [Open Cell book](examples/index.html#app=cell-book)

## Navigate and reconcile

### TV launcher · Orbit TV

![Orbit TV Home separates Apps, unfinished films in Play Next, and the Bracken film shelf.](examples/studio/previews/orbit-tv.webp)

Use the arrow keys to move focus. **Apps** opens the installed-app drawer without launching an app. A film in the Bracken shelf starts from the beginning. The same film in **Play Next** resumes at its saved position.

**Try it.** Open **Apps**, move focus to **Folio**, and press Enter. Open the next photograph, then press Escape. Focus returns to Folio in the drawer. Press Escape again to return to Home. Play **Pelagic** from the Bracken shelf, skip forward, and go back. Open **Pelagic** from **Play Next** to resume at that position. [Open Orbit TV](examples/index.html#app=orbit-tv)

Compare the Apps drawer and Play Next with [Sony's Android TV Home walkthrough](https://services.sony.co.uk/support/en/welcome-to-android-oreo?t=Topic2#apps) and the focus treatment with the [Android TV guidelines](https://developer.android.com/design/ui/tv/guides/styles/focus-system#cards).

### Smartphone home launcher · Pocket home

![Maps follows the pointer over the translucent Dock while Transit moves toward the vacant position. Neither placement is saved.](examples/studio/previews/pocket-home.webp)

Keep the next event and its location available while the user arranges favorites. Mark the original and the potential destination separately. A swap must not open either app.

**Try it.** Long-press **Maps** and choose **Edit Home Screen**. Drag Maps onto **Transit** in the Dock. The proposed exchange requires confirmation. Choose **Swap Maps and Transit**, then **Save**. Open Maps from its new position, and return to the same icon with **Back to home**. With a keyboard, choose **Edit**, then select Maps and Transit in turn. [Open Pocket home](examples/index.html#app=pocket-home)

### Financial tracker · Cashbook

![The bank statement and unpaid invoice share a date and amount, but their reference numbers differ.](examples/studio/previews/cashbook.webp)

Use one date axis for settled and projected balances. Align a candidate bank statement with the selected transaction before clearing it. Repeated merchant names are not enough to identify a match.

**Try it.** Open **Find & Match** on the Harbour Editions deposit. Choose `INV-023`. Its date and amount match, but its reference does not, so **Reconcile** is unavailable. Choose `INV-022` and reconcile. The cleared balance rises without counting the deposit twice in the projection. Remove the link to restore the pending entry without deleting either record. [Open Cashbook](examples/index.html#app=cashbook)

### SaaS operations · Service queue

![The assignee menu beside Acme's open conversation names the same case as the commit button.](examples/studio/previews/service-queue.webp)

Use a compact inbox to compare customers, deadlines, and owners. Give the selected conversation enough room to show the facts an agent needs before claiming it. An internal note belongs to its conversation. Undoing an assignment does not erase the note.

**Try it.** Select **Unassigned**, search for `Invoice export`, and open **Acme #104**. In **Assignee**, choose **You** and confirm with **Assign #104**. Acme leaves the unassigned list but its conversation stays open. Press **Next** to read **Orbit #112**, then **Undo #104**. Acme returns to the list without moving Orbit's conversation. [Open Service queue](examples/index.html#app=service-queue)

## Reference points

Compare the studies with the documented professional workflows. [Final Cut Pro](https://support.apple.com/guide/final-cut-pro/trim-clips-ver1632dcb2/mac) documents how a cut affects adjacent clips. [Android TV](https://developer.android.com/design/ui/tv/guides/styles/focus-system) documents focus treatments for remote navigation. The [Godot Inspector](https://docs.godotengine.org/en/stable/tutorials/editor/inspector_dock.html) displays the selected object's properties. The walkthroughs above describe the local examples.

Cut room uses NASA's [Earthrise photograph](https://images.nasa.gov/details/as08-14-2383), credited to Bill Anders, and NASA photographs of the Apollo 8 launch and the lunar farside.

See the [media and type credits](examples/studio/media/credits.html) for the other Apollo archive images, the Webb Carina image, Subtitle Fit's footage, and the bundled fonts.
