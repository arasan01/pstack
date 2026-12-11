---
name: principle-encode-lessons-in-structure
description: "Apply when you catch yourself writing the same instruction a second time, or notice a recurring correction. Encode the rule as a lint, metadata flag, runtime check, or script instead of more text."
hide: true
---

# Encode Lessons in Structure

Find the decision behind the repeated mistake. Prefer a design that rules it out. For example, derive a command list from the registry instead of checking that two lists match.

If the design still permits the mistake, check the rule where it first becomes observable. Try a past failure and a valid alternative. A check that rejects both needs a narrower rule.

Do not repeat an enforced rule in prose. If the distinction requires judgment, keep one instruction at the decision point and show an example where the choice changes.
