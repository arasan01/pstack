---
name: principle-fix-root-causes
description: "Apply when debugging. Trace each symptom back to the first place the system went wrong and fix it there. A guard is a fix only when the state it handles is legitimate."
hide: true
---

# Fix Root Causes

Fix the fault where it starts, not where the symptom appears. The root cause is the first point where the system does something it should not do or fails to handle a state it must support.

- Start with the reported failure. Use an existing trace if it shows where the state first went wrong. Reproduce or instrument the failing path when you need evidence to distinguish causes.
- Ask whether the state that triggered the symptom is legitimate. If it is, handle it where the code broke. If the state should never exist, find what produced it instead of hiding it with a check. Guards, retries, swallowed errors, clamped values, and discarded state often hide bugs.
- Fix every affected path within scope. Check the original failure and the nearest valid case. For example, a fix for duplicate deliveries must still process two distinct events with identical payloads.
- If finding the deciding fact took extensive investigation, propose a low-cost, always-on signal that would have made it visible immediately.
