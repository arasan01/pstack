---
name: create-verification-skill
description: "Create a project-local driver for real UI, CLI, service, or library behavior. Use for /skill:create-verification-skill, requests for a control or driver skill, or a project with no scripted way to exercise the product. Use /skill:maintain-verification-skill to audit an existing feature map."
---

# Create a verification skill

Write a `verify` skill that another agent can run without knowing the project. Follow the project's convention for `.omp/skills/verify/` or `.agents/skills/verify/`. In a monorepo, work in the affected package. Reuse an existing driver. If the target already has a skill with a feature map, use `/skill:maintain-verification-skill` instead of replacing it.

## 1. Interview the repo, not the user

Answer these questions from the codebase. Ask the user only for what you cannot observe.

- **Entry points.** What does a user use: a web UI, a CLI or TUI, a desktop app, an API, a mobile app, or a library? If the repo has several entry points, pick the primary one and note the rest.
- **Run.** How does the changed product run locally? Read the repo's build configuration and documented commands, such as package scripts, a Makefile, an Xcode project, or a Gradle project. Note ports, environment variables, seed data, authentication, device or simulator requirements, and supported platforms. For a library, build it and run a small real consumer through its public API. There may be no app or server to launch.
- **Drive.** Use existing project drivers and the session's supported tools first. Match the method to the product: browser automation for web or compatible Electron apps, native accessibility or platform automation for desktop or mobile apps, PTY helpers for a CLI or TUI, real requests for services, or a consumer program for libraries. Do not assume CDP, a debug port, or JavaScript. If a required capability is unavailable, report it instead of generating steps that cannot run.
- **Observe.** What evidence can you capture? Look for screenshots, terminal transcripts, response bodies, logs, exit codes, or database state.
- **Isolate.** Can two instances run side by side with separate ports, data directories, or profiles? If not, say so in the generated skill. Do not let two drivers use the same instance and risk corrupting the user's session.

If the checkout cannot build or start, fix setup within the brief or report the failing step before generating the skill. The skill may create a missing asset that the feature never uses, such as an empty static directory for an API. Label it as temporary and remove it during cleanup.

## 2. Generate the skill

Write `SKILL.md` at the project verification path you found. In its YAML frontmatter, set `name: verify` and write a `description` that names the product, its entry points, and when to use the skill. Frontmatter is required for discovery. Do not set `disable-model-invocation`. Include these sections. Use the repo's real details without placeholders.

- **Launch:** Give the exact build, installation, and run commands, as applicable. State what shows the product is ready, such as a log line, response, prompt, or running app. Ready means a user can use the mapped feature, not merely that a process or health endpoint responds. If the product uses a data directory, start with an empty one and include migrations and seed data. Include teardown. For a short-lived CLI or TUI, start each drive in its own isolated session. For a mobile or native app, identify the device or simulator and installed build. For a library, name the built artifact and the command that runs the consumer.
- **Doctor:** Provide a read-only check that confirms the target is usable. Check that the intended build or artifact, device, process, endpoint, or consumer dependencies are available. Check ownership and authentication when relevant. Do not require a port or server for a library. If something seems wrong, run this check first.
- **Drive:** Give the steps to exercise the product. Use real selectors and commands from this repo. Prefer stable identifiers, such as ARIA labels, data attributes, prompt strings, and route paths, over coordinates and tab order.
- **Evidence:** State what to capture and where to store it. Exercise the real user path rather than internal setters or test-only endpoints. Capture the action and resulting state, not just the final screen. Verify side effects such as files written, rows inserted, or messages sent alongside the visible result. Use mocks only where a production boundary already isolates the external system. When a dry-run or test mode is the safe option, check files, network activity, or git refs to confirm what the mode skips. Some dry-runs still touch the network or open a browser.
- **Isolation:** Use disposable accounts and data. Check the destination before a write. If the only route sends a real message or changes shared data without authorization, stop that drive and name the unmet prerequisite. Keep secrets out of commands and evidence.
- **Cleanup:** Give the steps to tear down instances the run created. Stop only what you started. Never kill by process name. Remove instances and scratch state, but keep the evidence in the location the skill names.
- **Helpers:** Make every script the skill ships executable. Show how to run it in the skill body.

## 3. Seed the feature map

Create `features/README.md` under the skill directory. Index one file per user-facing or consumer-facing feature. Start with the top three to five features from routes, commands, menus, public APIs, or docs. Include the changed path. Follow the [feature map example](references/feature-map-example/README.md) for the baseline, evidence, and index.

Give each file a title and a paragraph about the behavior. Use exactly these four second-level headings in order:

1. `Sub-features` gives each behavior a stable ID.
2. `How to get to it (user POV)` lists the entry points, including public API calls for a library.
3. `Driving it with <harness>` names the actual driver. Start with `Preconditions:`. Pair each action with its command and observable result. For a save, reopen the record to distinguish persistence from an optimistic UI update.
4. `Gotchas` records traps and missing seed data. Never weaken the journey to fit the data.

## 4. Prove the generated skill before handing it over

Follow the generated skill once from start to finish. Launch the product, run the doctor check, exercise one mapped feature, capture evidence, and clean up. One feature is enough for this run. Later runs can use the map to cover the rest. After cleanup, confirm that the evidence remains at the named location. Fix any failures. Run the generated cleanup after each failed attempt so no processes or ports remain in use. Until the skill has run, it is a draft. If you verified it on a substitute for the real target, such as a container instead of a fresh VM or a local stack instead of a remote one, list every setup step the substitute performed that the target will not. Those steps stay unverified until a run on the real target covers them.

## 5. Offer the maintenance loop

Give the skill path, the feature ID and entry point you exercised, the observed result, and the evidence location. Distinguish mapped paths from tested ones. Point to `/skill:maintain-verification-skill` for future audits. Suggest a schedule only on request.
