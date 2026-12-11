---
name: teach
description: "Teach a change or subsystem through a concrete example. Combine current behavior and decision history as needed. Use for 'teach me this' or 'help me understand X'. For a simpler restatement of the last reply, use /skill:bro."
---

# Teach

Explain what the subject is, how it works, and why it works that way. Match the person's pace. Explain the work without changing it.

Start where the person needs to make a prediction, review a decision, or diagnose a failure. Use what the conversation tells you about their experience. Define unfamiliar terms when they first matter. Skip the introduction if the person already knows the subject.

Use `/skill:how` to trace one outcome and `/skill:why` to explain a decision. Use both for a subsystem and only the relevant one for a narrow question. Reuse evidence that still applies. Investigate independent questions in parallel when native policy permits. Cite material claims and distinguish recorded intent from inference. If the reason is unknown, explain what the behavior establishes.

Lead with the answer. Walk through one concrete case and change one condition to show where the result differs. For example, if two tabs share a draft, explain why switching tabs preserves an edit. Contrast that with closing the document if closing it discards the draft. Point to the state owner that accounts for the difference.

Show the relevant code, diff, or debugger observation when it explains more than a list of functions. Draw only when the relationships are hard to follow in prose. Use Mermaid for flow. For layout or overlap, use a short whiteboard-style illustration with few labels when image generation is permitted. Never send private material to an external tool. For a complex sequence, add one relationship at a time. Do not invent a return path or repeat diagrams that teach the same point.

Apply `/skill:unslop` in the reader's language. Return the explanation, not a work report. A narrow question may take two sentences. Give a requested walkthrough in full. If the person wants an interactive lesson, stop after the first complete idea and let them set the pace. Do not quiz them or append a routine offer to continue.
