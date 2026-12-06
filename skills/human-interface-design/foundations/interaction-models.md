# Discovering actions and understanding their results

## Affordances, signifiers, mapping, and feedback

A vertical line on a waveform could mark the playhead or a trim boundary. If users cannot tell which, check what they can do, what cues they see, and what changes when they act.

| Concept | Meaning | Waveform editor example |
| --- | --- | --- |
| Affordance | What a person can do with an object using the input available to them. | A mouse user can drag the trim boundary. A hairline hit area makes the same action hard with a finger. |
| Signifier | A cue that shows where or how to act. | Use a handle, a **Start** label on selection, or a cursor change. Drawing a handle does not enlarge the hit area. |
| Mapping | How a control's position or movement relates to its effect. | Drag the left boundary right to move the start later. Mark the retained and excluded regions so the user can predict which part gets shorter. |
| Feedback | What the interface shows about the input it accepted and the result. | During a drag, update the start time, remaining duration, and waveform together. Show when the app accepts an export request and when the exported file is ready. |
| Constraint | A rule that prevents an inapplicable action or an invalid state. | If the start cannot pass the end, stop the drag at the boundary. If the handles swap roles when they cross, update the labels and focus. |

The **gulf of execution** is the gap between the user's goal and knowing how to act. If someone wants to remove leading silence but cannot grab the trim boundary, check the cues and hit area. The **gulf of evaluation** is the gap between seeing the result and knowing whether it meets the goal. If someone trims the audio but thinks they deleted part of the original file, check whether the interface explains nondestructive editing and offers a way to audition or undo the edit.

## Mental and conceptual models

A mental model is what a user expects the system to do. A conceptual model is how the interface presents objects, their relationships, and what users can do with them. Implementation class names do not explain those relationships.

In an OBS dock, **Scene B's Mic** implies that the microphone belongs to B alone. If live scene A uses the same input, label it **Input Mic** and show **Shared by A and B**. Hiding an item in B changes that scene. Muting the shared input affects the input itself. Before the user acts, ask what they expect to hear in the broadcast and which cue supports their prediction. One correct answer does not tell you whether the user will make the same prediction on another screen.

## Slips and mistakes

A slip occurs when a user plans the right action but carries it out incorrectly. Muting the neighboring channel suggests a slip. Check target spacing, unexpected row reordering, and how to undo the mute. A mistake starts with the wrong interpretation or plan. If a user activates the intended button to mute monitoring but silences the broadcast, making the button larger will not clarify its scope. Show which input and route the control affects and their current state before the user acts.

![Source-by-destination matrix with Mic 2 to Broadcast pending while other routes remain on or off](../assets/studies/routing.webp)

Ask the user what changing the cell at the intersection of **Mic 2** and **Broadcast** would affect. The headers identify the source and destination. **Pending** says the device has not confirmed the change, so the output may still sound the same. A lit square alone does not identify the destination or say whether the change took effect.
