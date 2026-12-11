### Feature

Start with the result the user can observe. Preserve the entry point, constraints, and stopping point from the brief.

1. **Trace the affected behavior.** Use [the current system sketch](../SKILL.md#before-choosing-a-change). For interface work, read `/skill:human-interface-design` before planning or delegating. Carry the task, decisive evidence, expected result, and unaffected state through implementation and verification.
2. **Resolve the design.** Use `skill:architect` for structural decisions. For UI, check [what the approval covers](../../human-interface-design/SKILL.md#choose-the-outcome). Reuse decisions approved for the target platform and interaction. For a new direction or an uncovered platform, follow [Prototype](prototype.md) for the affected decisions. Stop at the preview unless the user requested implementation and approved the direction.
3. **Choose ownership.** Identify prerequisites and shared state before splitting work. Keep coupled changes with one owner. For independent slices, follow [Subagents](../SKILL.md#subagents). Give each writer a distinct destination, the data model, the relevant decisions, and an observable check. Do not run checks against files another worker is still editing.
4. **Implement the complete path.** Use `skill:principle-model-the-domain` to choose the representation before adding branches. Update all affected consumers of shared behavior. For UI work, connect the remaining destinations and recovery paths after the first interaction works.
5. **Verify the result.** Use the project's driver and the intended host. Exercise the case that changes the outcome and the case that must remain unchanged. Report missing evidence rather than substituting a build, preview, or screenshot for behavior.
6. **Review.** Obtain an independent correctness review from someone who did not author the change. Use `skill:interrogate` for a contested design. If review is unavailable, report the unmet requirement and do not ship.
7. **Deliver within scope.** If commits are requested, order them by dependency with `skill:principle-sequence-verifiable-units`. For an authorized PR, follow [Opening a PR](opening-a-pr.md).

**Reply:** Describe the observable change, the decisive tradeoff, verification results, and any unresolved decision. Keep internal task assignments out of the handoff.
