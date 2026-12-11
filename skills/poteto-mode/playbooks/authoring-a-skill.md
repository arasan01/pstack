### Authoring or modifying a skill

1. **Choose the source.** Identify the editable checkout or project skill directory, such as `skills/` or `.agents/skills/`. Never edit an installed plugin or cache. Get explicit permission for user-wide changes.
2. **Define the decision.** State when the skill applies, what it produces, and where it stops. If two skills sound alike, give an example that distinguishes them.
3. **Write only what changes the work.** Check the rules, calling playbook, and helpers that apply together. Resolve conflicting defaults at the decision point rather than adding another override. Use `skill:principle-encode-lessons-in-structure` for rules a check can enforce. Refer to other skills by `skill:name` and resolve supporting files relative to the selected skill.
4. **Check discovery.** Validate `name`, `description`, supporting files, and cross-skill links. Test structural changes. Use [Eval](eval.md) when the decision depends on whether the new instructions change behavior.
5. **Publish only on request.** If authorized, follow [Opening a PR](opening-a-pr.md).

**Reply:** Explain which decisions changed, what you verified, and what remains untested.
