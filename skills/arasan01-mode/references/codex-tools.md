# Codex native operations

Use the tools and permissions exposed by the active Codex session in ChatGPT desktop or the CLI. Respect project instructions, sandbox boundaries, approval requirements, and the user's scope. An installed plugin does not grant access to files, network services, or other sessions.

## Installed skills and scripts

Read one skill or supporting document per tool call. If a result is truncated, read the missing ranges in smaller chunks before applying the instructions. A successful command does not mean the whole file reached you.

For a bundled `skill:name`, read `../<name>/SKILL.md` relative to the directory containing the active stack skill's `SKILL.md`. For example, from the installed `arasan01-mode/` directory, `skill:how` resolves to `../how/SKILL.md`. Use the same rule for internal principles and workflows even when they are absent from the skill picker. Do not search the target checkout for another copy or assume a plugin cache location.

Resolve each reference and script from its owning skill. In playbooks, `skills/arasan01-mode/` means the installed `arasan01-mode/` directory. Run the resolved absolute script path from the target project. Keep project paths relative to that project. Report a missing required file instead of substituting a similarly named skill.

Resolve optional external helpers through the skills Codex makes available, not as stack siblings. If an applicable helper is missing, disclose the gap and continue with the existing workflow.

## Delegation and review

- Follow the current delegation rules, including any requirement for an explicit user request. A playbook alone does not authorize spawning agents. Use the native planning tool if available.
- Use only the subagent roles, parameters, and lifecycle tools exposed in this session. A skill name describes a method, not a registered Codex agent. Give each delegate the absolute worker path, relevant skill IDs and resolved paths, and a self-contained assignment. Keep reviewers independent of authors.
- Respect concurrency limits. Continue independent work while workers run. Collect results through the host, and confirm a writer stopped before reassigning its files. If the host cannot stop it, keep its output isolated.
- Use the host's model and reasoning defaults. For an explicit comparison, use only supported choices. Report unconfirmed model diversity or unavailable independent runs. Never simulate a second reviewer or route work through a separate agent registry.

## Tools and session history

Use the available file, patch, shell, and product-specific tools. Run the project's verification driver against the real artifact. Report missing capabilities, including a browser, background watcher, or scheduler, when they limit the requested result. A shell process does not guarantee another agent turn.

For [Session pickup](../playbooks/session-pickup.md), prefer the shared project checkpoint. Follow `skill:recall` for authorized workspace history. A Codex thread or rollout may be unavailable in another client. Use only accessible evidence and identify any gaps.
