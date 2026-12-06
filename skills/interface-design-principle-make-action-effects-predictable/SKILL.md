---
name: interface-design-principle-make-action-effects-predictable
description: "Use when designing or reviewing a command whose target, commit point, or effect might differ from what the user expects. Covers selection, preview, saved changes, and effects on shared or live outputs."
hide: true
---

# Make action effects predictable

Before choosing a label or control, identify what the action affects, when it takes effect, and what must stay unchanged. Derive the target from what the action actually operates on, not from the panel that contains the control.

- Keep looking, selecting, or changing the view separate from editing the work. Do not change the work or add to its edit history for an action that only changes the view. A control in a preview can still edit a shared object. Show that effect instead of promising it is limited to the preview.
- At the point of action, show enough about the target and consequence for the user to decide. To prevent a likely mistake, consider a constraint, preview, or Undo. Make ambiguous irreversible effects explicit before they take place. Do not add a confirmation to every reversible action.
- Distinguish a press or pending request from a confirmed result. Show the result for the named target. If separate states matter to the next action, give them distinct cues even when their immediate output is the same.

Ask what the user expects before they act. Check the actual target and result. Check a nearby object that looks affected but should stay unchanged. If the action changes a shared object, inspect another view or destination that uses it. Check the label and the effect separately.

In [Monitor Mix](../human-interface-design/designbook/examples/monitor-mix/DESIGN.md#components), disconnect Music from Broadcast without muting Music or changing Speech's send. A connected send at zero and a disconnected send have distinct cues. In [OBS Studio Mode](../human-interface-design/designbook/obs.md#studio-mode-scene-items-and-shared-sources), selecting a Preview scene leaves Program alone, but muting a shared input can affect Program. Check each action by its own target.
