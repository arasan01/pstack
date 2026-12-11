# Review Tone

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
- For parallel reviews with `skill:swarm`, these instructions override its aggregation rules. Keep the per-reviewer reports on disk as detail files. Consolidate the judgments in the summary and link the detail files.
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
