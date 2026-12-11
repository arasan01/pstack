---
name: principle-laziness-protocol
description: "Apply when refactoring, evaluating diff size, or tempted to add abstractions, layers, or signal threading. Bias toward deletion and the smallest change that solves the problem."
hide: true
---

# Laziness Protocol

Make the smallest change that solves the whole problem. Count how many places must agree after the change, not just how many lines changed.

Put a decision with the code that owns the facts. Pass a flag only when callers need a yes or no. If they must distinguish a denied request from a pending one, preserve that distinction in the result.

Prefer changing one shared decision to adding a workaround in each caller. Leave unrelated cleanup out.
