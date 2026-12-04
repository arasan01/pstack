---
name: principle-attack-the-premise
description: "Apply when two or more fixes that share one premise have failed the same gate. Write the premise down and test it directly before another fix depends on it."
hide: true
---

# Attack the premise

When two or more fixes that share one premise have failed the same gate, suspect the premise, not the fixes.

- Write down the premise as one sentence that states what every failed fix assumed.
- Test it before the next fix. Choose an observation that would differ if the premise were false.
- If the evidence contradicts the premise, look for a pattern common to the failures that the premise did not predict. If the evidence points to the cause, remove the cause instead of compensating for it.

Do not start the next fix before the premise is written down and tested.

Match the check to the premise. Measure per-actor work and trace its assignment only when testing imbalance. An even distribution weakens that hypothesis but does not rule out a shared defect.
