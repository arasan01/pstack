---
name: principle-fix-root-causes
description: "Apply when debugging. Trace each symptom back to the first place the system went wrong and fix it there. A guard is a fix only when the state it handles is legitimate."
hide: true
---

# Fix Root Causes

Fix the fault where it starts, not where the symptom appears. The root cause is the first point where the system does something it should not do or fails to handle a state it must support.

- Reproduce the problem first. Ask "why" until you find the wrong decision in the code. If you get stuck, instrument the code and read the actual state.
- Ask whether the state that triggered the symptom is legitimate. If it is, handle it where the code broke. If the state should never exist, find what produced it instead of hiding it with a check. Guards, retries, swallowed errors, clamped values, and discarded state often hide bugs.
- Fix every place with the same fault, not just the first instance you found.
- If finding the deciding fact took extensive investigation, propose a low-cost, always-on signal that would have made it visible immediately.
