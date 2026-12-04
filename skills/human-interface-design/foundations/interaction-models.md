# Discovering actions and understanding their results

## Affordances, signifiers, mapping, and feedback

A vertical line on a waveform could indicate playback position or a draggable trim boundary. Its appearance may not reveal which. Separate these questions to identify what needs to change.

| Concept | Meaning | Waveform editor example |
| --- | --- | --- |
| Affordance | An action made possible by the relationship between a person's capabilities, input method, and an object. | A pointer can grab the boundary and move it to trim. If the hit region is only a hairline wide, the same action is difficult with a finger. |
| Signifier | A cue that indicates where and how to act. | A handle on the line, a “Start” label on selection, or a changed cursor. Drawing the handle alone does not enlarge the hit region. |
| Mapping | The relationship between a control's direction, magnitude, or placement and its effect. | Moving the left boundary right advances the start. Distinguish retained and excluded regions so users can predict which side gets shorter. |
| Feedback | Information about what the system accepted and what changed. | Start time, remaining duration, and waveform update together during dragging. During export, distinguish request acceptance from file completion. |
| Constraint | A mechanism that prevents an inapplicable action or invalid state. | If the start cannot pass the end, stop at the boundary. If crossing exchanges their roles, update the labels and focus accordingly. |

**Gulfs of execution and evaluation.** For someone removing leading silence, the gulf of execution is the gap between their goal and knowing how to act on the waveform. The gulf of evaluation is the gap between seeing the result and knowing whether the goal was achieved. If users cannot grab the boundary, inspect cues and hit geometry. If they succeed but fear they deleted part of the original file, inspect how the UI communicates nondestructive scope, auditioning, and undo. Both may say “make it clearer” while needing different changes.

## Mental and conceptual models

A mental model is a user's understanding of how an action will affect the system. A conceptual model is the coherent account of objects, relationships, and operations that the interface presents. Matching class names in the implementation does not teach those relationships.

An OBS dock labeled “Scene B's Mic” suggests a microphone exclusive to B. If live scene A references that input too, label it “Input Mic” and show “Shared by A and B.” Hiding a scene item in B and muting the input affect different objects. Ask what will happen to broadcast audio before pressing the button, then ask which visible cue supported the prediction. A correct guess may not carry over to the next screen.

## Slips and mistakes

A slip occurs when the goal and plan are sound but execution goes astray. A mistake originates in the interpretation or plan. Muting an adjacent channel suggests a slip: inspect target spacing, unexpected row reordering, and ease of undo. Pressing the intended button to mute monitoring and accidentally silencing the broadcast suggests a mistake: enlarging the control leaves the scope mismatch intact. Make the target, route, and state understandable before activation.

![Source-by-destination matrix with Mic 2 to Broadcast pending while other routes remain on or off](../assets/studies/routing.webp)

Predict what changing the intersection of Mic 2 and Broadcast would do. The headers establish direction, while Pending explains why the output might still sound unchanged. A lit square alone would leave both the destination and the timing open to interpretation.
