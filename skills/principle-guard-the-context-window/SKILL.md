---
name: principle-guard-the-context-window
description: "Apply when context is filling up: large outputs, long files, repeated reads, fan-out planning. Route bulk to subagents; keep summaries in the main thread, not raw payloads."
hide: true
---

# Guard the Context Window

When context overflows, reasoning quality drops, compression can distort information, and work can stop.

Limit the number of files and turns per phase. Account for the context each mechanism consumes.
