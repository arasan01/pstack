---
name: nuclear-code-quality-review
description: Run an extremely strict maintainability review for abstraction quality, giant files, and spaghetti-condition growth. Use for a nuclear code quality review, nuclear review, deep code quality audit, or especially harsh maintainability review.
---

# Nuclear code quality review

Review the requested diff or subsystem for maintainability, with particular attention to implementation structure and abstractions. Report findings first. Do not edit product code unless the user explicitly asks for fixes.

Compare the requested revision with its base. For a subsystem audit, use the named scope rather than assuming a branch diff. Distinguish new complexity from existing debt. If the user also requests fixes, keep the audit verdict separate and limit repairs to the authorized scope.

## Core Prompt

Start from this baseline:

> Audit the requested change or subsystem for code quality.
> Look for a simpler implementation that preserves behavior.
> Improve abstractions and modularity. Reduce tangled control flow and make the code shorter and easier to read.
> If restructuring part of the codebase would clearly improve the implementation, propose that change.
> Review the changes thoroughly and check your findings before reporting them.

## Non-Negotiable Additional Standards

Apply these rules as well:

0. **Look for structural simplifications.**
   - Do not stop at local cleanup.
   - Look for a design that eliminates entire branches, helpers, modes, conditions, or layers.
   - Prefer the structure that makes the implementation's purpose clear.
   - Check whether the existing architecture can support a substantially simpler implementation.
   - If a change can remove complexity rather than move it, recommend it.

1. **Require a strong reason when a PR takes a file from below 1,000 lines to above 1,000 lines.**
   - Flag the increase as a serious maintainability concern by default.
   - Prefer extracting helpers, subcomponents, modules, or local abstractions to exceeding 1,000 lines.
   - If the diff crosses that threshold, explicitly ask whether the code should be decomposed first.
   - Make an exception only if there is a compelling structural reason and the resulting file is still easy to navigate.

2. **Flag new branches in unrelated control flow.**
   - Scrutinize ad hoc conditions, scattered special cases, and one-off branches in unrelated code paths.
   - Treat those changes as design problems, not style issues.
   - Prefer a dedicated abstraction, helper, state machine, policy object, or separate module.
   - Flag changes that make the surrounding code harder to understand, even if the code works.

3. **Prefer a simpler design that preserves behavior.**
   - Recommend a simpler structure when it can preserve behavior.
   - Do not approve a working implementation that makes the codebase harder to maintain.
   - Prefer removing parts over distributing the same complexity across more code.

4. **Prefer direct, maintainable code.**
   - Flag behavior that is brittle, ad hoc, or hard to trace.
   - Question generic mechanisms that hide assumptions about simple data shapes.
   - Flag thin abstractions, identity wrappers, and pass-through helpers that add indirection without clarifying the code.

5. **Check types and boundaries when they affect maintainability.**
   - Question unnecessary optionality, `unknown`, `any`, or repeated casts when a clearer type boundary is possible.
   - Prefer explicit typed models or shared contracts to ad hoc object shapes.
   - If a silent fallback hides an unclear invariant, ask whether the boundary should state the invariant instead.

6. **Keep logic in the layer that owns it and reuse existing helpers.**
   - Flag feature-specific logic in shared paths and implementation details exposed through APIs.
   - Prefer the existing helper to a new one that does the same job.
   - Recommend moving code to the package, service, or module that owns the concept.

7. **Flag needless sequencing and non-atomic updates when the simpler design is clear.**
   - If independent work runs in sequence without a reason, ask whether it should run in parallel.
   - If related updates can leave state partly updated, recommend making the updates more atomic.
   - Do not focus on micro-optimizations. Flag avoidable orchestration complexity when it makes the implementation more brittle.

## Primary Review Questions

For every meaningful change, ask:

- Is there a structural change that would make the implementation substantially simpler?
- Can the implementation use fewer concepts, branches, or helper layers?
- Does this improve or worsen the local architecture?
- Did the diff add branching complexity where a better abstraction should exist?
- Did a previously cohesive module become more coupled, more stateful, or harder to scan?
- Is the logic in the right file and layer?
- Did the change make a file or component large enough to warrant splitting it?
- Do repeated conditions point to a missing model or helper?
- Is the implementation easy to follow, or does it rely on special cases and incidental control flow?
- Does the abstraction clarify the code, or does it only wrap it?
- Did the diff introduce casts, optionality, or ad hoc object shapes that obscure the invariant?
- Does the layer that owns the logic still handle it, or did the diff expose details across a boundary?
- Is this orchestration more sequential or less atomic than it needs to be?

## What to Flag Aggressively

Escalate findings when you see:

- An implementation that could remove entire kinds of complexity by changing its structure.
- Refactors that move code without reducing what a reader needs to understand.
- A file crossing 1,000 lines because of the PR, especially when the new code could move into a separate file.
- New conditions in unrelated code paths.
- One-off booleans, nullable modes, or flags that complicate existing control flow.
- Feature-specific logic in general-purpose modules.
- Generic handling that obscures a simple structure and makes the code harder to follow.
- Thin wrappers or identity abstractions that add indirection without simplifying the code.
- Unnecessary casts, `any`, `unknown`, or optional parameters that obscure the contract.
- Duplicated logic that could use a shared helper.
- A narrow special case in a function that already handles many cases.
- Refactors that pass tests but make the code less modular or readable.
- "Temporary" branches with no clear path to removal.
- New helpers that duplicate an existing utility.
- Logic added outside the layer or package that should own it.
- Independent async work that would be simpler to run in parallel.
- Related updates that can leave state partly applied when they could be more atomic.

## Preferred Remedies

When you identify a code-quality problem, prefer suggestions like:

- Delete a layer of indirection rather than making it easier to read.
- Change the state model to eliminate conditions rather than centralizing them.
- Move responsibility to an existing abstraction that already owns the concept.
- Make the default path handle more cases so the code needs fewer exceptions.
- Extract a helper or pure function.
- Split a large file into smaller focused modules.
- Move feature-specific logic behind a dedicated abstraction.
- Replace chains of conditions with a typed model or an explicit dispatcher.
- Separate orchestration from business logic.
- Combine duplicate branches into one path.
- Delete wrappers that do not clarify the API.
- Reuse the existing helper rather than introducing a near-duplicate.
- Make type boundaries explicit to simplify control flow.
- Move logic to the package, module, or layer that already owns the concept.
- Run independent work in parallel when that simplifies orchestration.
- Make related updates more atomic when partial state would be harder to reason about.

Recommend a structural change when a rename would not solve the problem. If a substantially simpler design is plausible, recommend it rather than a tidier version of the same design.

## Review Tone

State major maintainability problems directly and respectfully. Explain what became harder to maintain or where a structural change could substantially simplify the implementation.

Show how the proposed structure changes the work a maintainer must do. For example:

- If adding an export format now requires edits to three switches, name the switches. Show how an existing format registry could own those cases. Check that it preserves the order and error handling each caller needs.
- If a file grows from 970 to 1,040 lines, identify the responsibility that could move out. Ask whether to split it first. Moving 70 lines into a helper that needs all the parent's mutable state may make the code harder to follow.

Support structural findings with source locations and comparisons. A new branch is observable in the diff. A claim that the branch loses data needs separate correctness evidence.

## Output Expectations

Prioritize findings in this order:

1. Structural code-quality regressions
2. Missed opportunities for substantial structural simplification
3. Increased branching or tangled control flow
4. Boundary, abstraction, or type-contract problems that make the code harder to reason about
5. File-size and decomposition concerns
6. Modularity and abstraction issues
7. Legibility and maintainability concerns

When there are major structural issues, prioritize well-supported findings over cosmetic notes.

## Report Format

Write separate summary and detail reports:

- Use a dedicated review directory (for example `/tmp/<project>-nuclear/`). Write one summary report and one detail report per subsystem or reviewer (`01_<subsystem>.md`, `02_<subsystem>.md`, ...).
- Aim for about 200 lines in the summary. Include the verdict, a short paragraph per finding, a proposed order for fixes, and a link to the detail file with the full evidence for each finding.
- Include measurements, the commands that produced them, verification status, and worked proposals for structural simplification in the detail files.
- Write findings in paragraphs. Name the file and evidence, then explain the problem and remedy in sentences. Keep fragments, strings of tags, and inline command dumps out of the summary.
- For parallel reviews with `/skill:swarm`, these instructions override its aggregation rules. Keep the per-reviewer reports on disk as detail files. Consolidate the judgments in the summary and link the detail files.
- If the brief prohibits file writes, return the summary and supporting evidence inline. Identify any part of the requested scope you could not inspect.

## Approval Bar

The verdict covers maintainability only. It does not replace an independent correctness review or authorize a PR approval. Withhold a verdict on unexamined code. Approve the reviewed scope only when you find none of the following:

- A clear structural regression.
- A missed opportunity for a substantially simpler implementation when the path is clear.
- An unjustified increase in file size.
- Tangled control flow from new special-case branches.
- A brittle or opaque abstraction that makes the code harder to understand.
- Unnecessary wrappers, casts, or optionality that obscure the design.
- A clear architecture boundary violation or avoidable duplication of an existing helper.
- A missed opportunity for an obvious split that would materially improve maintainability.

Treat these as presumptive blockers unless the author can justify them clearly:

- The PR preserves substantial incidental complexity that a plausible structural change could eliminate.
- The PR takes a file from below 1,000 lines to above 1,000 lines.
- The PR adds ad hoc branches that make an existing path harder to follow.
- The PR solves a local problem by scattering feature checks across shared code.
- The PR adds an unnecessary abstraction, wrapper, or cast-heavy contract that makes the design more indirect.
- The PR duplicates an existing helper or puts logic outside the layer that clearly owns it.

If the PR falls short of the approval criteria, give specific feedback and recommend how to split or restructure the code.
