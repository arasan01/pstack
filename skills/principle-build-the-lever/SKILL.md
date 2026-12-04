---
name: principle-build-the-lever
description: "Apply to any non-trivial work, not just bulk work: edits, migrations, analyses, checks. Build the tool that does it or proves it (codemod, script, generator, or a skill your subagents follow) instead of working by hand. The tool is the artifact a reviewer can rerun."
hide: true
---

# Build the Lever

If the work isn't trivial, build a codemod, script, generator, or rerunnable check instead of doing the work by hand. This applies even if the work doesn't repeat. Skip the tool only for a couple of obvious edits.

- Do the first unit by hand. Then build the tool and prove that it works by rerunning it on that unit. Make it safe to rerun.
- Prefer a deterministic tool to delegating the work. If you delegate, put the steps, verification requirements, and scope limits in one skill that delegates read and cannot edit.
- The diff must include the script, codemod, generator, or delegate skill. Commit the file when the work outlives the session.
- Build the smallest script that does or proves the job, never a framework.
