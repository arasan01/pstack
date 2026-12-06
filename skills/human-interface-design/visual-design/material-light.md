# Directing light on a control surface

Use the [material principle](../../interface-design-principle-make-material-explain-structure/SKILL.md) to decide which relationships need material or depth. Use the treatments below to render and inspect them.

Use light and shadow to show a control's shape, finish, and height above the panel. A highlight marks a face turned toward the light. A contact shadow shows where the control meets its support. Brushed metal spreads reflections differently along and across the grain. Choose a finish, such as machined, satin, polished, or flat, before choosing colors or gradients. Color or a gradient alone does not make a control look luxurious.

![Three Gain keys with identical On indicators. The raised satin key catches light on its upper-left rim. The pressed key sits deeper and casts a shorter shadow.](../assets/key-light-study.svg)

Read the three **Gain** keys from left to right. All three have the same cap size, label, and **On** indicator. The flat cap shows the outline. The raised cap has a bright upper-left bevel and a shadow below. The pressed cap sits deeper, with a dimmer upper rim and a shorter shadow. Light and shadow distinguish the raised and pressed positions. The **On** indicator shows the latched state.

## Choose which parts need material

Use flat marks for values that share a scale, such as ledger amounts, chart points, and drafting dimensions. Depth on a value can shift its apparent baseline or make it look more important.

Use a raised face or a recess when a control has a physical analogue. A fader cap protrudes over its rails. A pressed key drops toward the panel. Keep the signal, keyboard focus, and latched state separate from the lighting.

Use spatial depth when the shape of the object matters. A cylinder's shading can show where a gauge touches. Keep its dimensions and tolerance marks in a flat projection. Use paper, ink, and cloth only where their physical properties explain the task, such as showing the reverse of a printed sheet or the overlap of woven threads.

Use acrylic to separate an overlay from the map, photo, or wallpaper below it. Keep the surrounding content recognizable. Do not add a background gradient just to make the blur visible. Keep dense text on an opaque background. Compare the overlay over bright, dark, and busy regions. Provide an opaque fallback when blur is unavailable or the user requests less transparency. See [Apple's materials guidance](https://developer.apple.com/design/human-interface-guidelines/materials).

Turn on reduced transparency while the overlay is open. Check each translucent layer over a contrasting background. On the web, inspect the computed background opacity and backdrop filter as well as the design tokens. Check that the background no longer shows through and that the controls remain readable. Turn the preference off and verify that translucency returns without resetting the task.

Compare the treatment with a plain version at the same size and state. Keep the treatment if it helps users identify a control's position, distinguish layers, or recognize an action. Specify the chosen material and where to use it in the project's `DESIGN.md`. Do not force the same treatment on neighboring tools with different tasks.

## Build the material in passes

1. **Silhouette.** Draw the plate, cap, and label in flat tones. Check that the control is identifiable at actual size. Reserve an outline for keyboard focus before adding a rim.
2. **Light direction.** Place one broad light above the panel. Across neighboring controls, highlight upper bevels and place shadows on the opposite side. The upper edge inside a recess can stay dark where its lip blocks the light. If you shade the cap and the recess alike, users may not be able to tell which protrudes.
3. **Finish.** For satin, spread the reflection and keep the brightest edge on the bevel. For a polished accent, use a narrow, bright reflection on a small area. Place the label where brightness stays consistent. In a 3D renderer, vary roughness without changing geometry or lighting. For a 2D skin, draw the highlight and shadow you need. See [Blender Principled BSDF](https://docs.blender.org/manual/en/latest/render/shader_nodes/shader/principled.html).
4. **State.** For a pressed key, darken the contact area or reduce the apparent height. Keep the hit area fixed so the press animation cannot move the release target. Use distinct cues for disabled, focused, selected, and overload states. Check that each cue remains visible when states coincide.
5. **Restraint.** Put the most detailed material on the main control or panel. A bright reflection on every meter can compete with the signal. A glossy background can make one end of a label harder to read than the other. Check contrast at the least legible point, including selected and disabled states.

**Acceptance exercise.** Show two variants in grayscale at actual size with a live meter beside the key. Ask which edge is raised, which control has focus, and whether gain is active. Record finish preferences separately. If people prefer satin but read the reflection as an **On** indicator, keep the finish and put state on a fixed marker. Repeat at fractional scaling, with increased contrast, and with reduced motion. If you use blur, compositing, or animated reflections, profile resizing with a bank of repeated controls.
