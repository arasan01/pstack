# Word the prompt

Use the user's own terms. Give them one prompt they could send, not a list of skills to operate. If the outcome and stopping point are clear, keep the request short.

## Put in

- What the user was doing and what they expected. Preserve the symptom, relevant input, and any evidence they already supplied.
- What should change and what must not. Include a required implementation method when it is a real constraint.
- How to recognize success. Ask for an observable result, such as reopening a saved draft, rather than a generic request to test thoroughly.
- Where to stop. Distinguish an explanation, a plan, a working preview, a local change, and a published PR.

## Leave out

Do not turn a suspicion into a diagnosis. If the user suspects a cache, keep it as a hypothesis and ask what would distinguish a stale response from a rendering error. Never discard a reported symptom because it conflicts with that hypothesis.

Avoid specifying a sequence of helpers unless the order itself matters. For example, "Explain why the selection disappears on Back. Do not change the app" already sets the task and its limit.

## Load the context first

For a confusing report, use `/skill:in-your-own-words` to check the interpretation. Use `/skill:recall` when relevant prior work is missing from the conversation. If the user supplies the exact issue or file, start there.

Use `/skill:how` for behavior and `/skill:why` for a recorded decision. Use `/skill:teach` when the user wants to understand the reasoning through an example, not to defend a predetermined conclusion.

## Design before the plan

Ask for competing prototypes only when a trial can settle a real choice. Name the task that exposes the difference. For example, "Show how I would compare two takes on a phone and return to the same playback position. Let me try it before changing the app."

For an approved design, identify the version and target platform instead of requesting another design round. For a plan-only request, ask for dependencies and a way to verify each step without authorizing implementation.

## Follow up short

"Continue" resumes the agreed task. If the previous reply offered several actions, identify the one you want. For a different task, state the new outcome. Do not rely on a magic reset phrase.

## Before stepping away

Specify the stopping condition, permitted changes, and what must wait. For example, "Fix the import locally. Check both encodings and leave a decision log. Do not push. If the sample is missing, tell me which input you need."

Absence does not grant permission or enable a scheduler. Check the available tools before promising monitoring or a future update.

## Steer in one line

- "Stop at the reproduction. I haven't asked for a fix."
- "Show the stored value after reopening, not just the build result."
- "Keep the existing navigation. Compare only the two ways of editing the range."
