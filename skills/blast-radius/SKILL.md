---
name: blast-radius
description: "Find what a change could break somewhere else before it ships, beyond the diff, and prove the one fact it's safe because of by running real code instead of writing it up. Use for 'blast radius of X', 'what could this break', reviewing a small diff you don't trust, or a brief that asserts something about existing code ('make X public', 'X already handles Y') before you design against that assertion."
---

# Blast radius

Before a change ships, find what it could break beyond the diff. Use this skill for requests such as "blast radius of X" or "what could this break", or when reviewing a small diff you do not trust. If the brief makes a claim about existing code, such as "make endpoint X public", test the claim before designing the change. Use what you learn about the consumers to decide on the design.

Use `how` to explain what the code does and `why` to explain the decisions behind it. Use this skill to find what the change could break elsewhere.

A list of callers is not enough. Investigate failures a symbol search cannot show.

## Don't trust your own writeup

A convincing explanation does not establish that a change is safe. Find the one or two facts the change depends on and test them by running real code. Report the evidence, not only the explanation.

### How sure are you

For each fact the change depends on, reach the strongest level of evidence you can at low cost. Report the level you reached:

1. State the claim. A claim on its own is not evidence.
2. Cite a real `file:line` or the library's own source.
3. Trace the failure step by step and show why it cannot occur.
4. Run a script or test that calls the real code and fails clearly if the claim is false.
5. Reproduce the case in the running app.

For step 4, a short script is usually enough. Import the same library the app ships and call the exact function at issue.

## Steps

1. Read the diff, PR, and commits. Name the changed symbols and explain behavior that is not obvious from the diff.
2. Identify the key fact that would make the change safe. For example, a call may remove only cache entries that are already dead and change nothing else. Focus on the fact that would rule out most of the suspected failures.
3. Read the library source and check the pinned version and any local patch. Check when the affected code runs, such as in a microtask or during unmount or teardown, and look for differences between Solid and React. Trace dependencies a symbol search misses, such as API response JSON, a database column, a wire format, a reader in another language, a feature flag, or a consumer three calls downstream.
4. State how likely each risk is and what a failure would cost. Separate confirmed risks from risks the evidence rules out. Cite actual `file:line` references, even when a search finds no caller.
5. Write and run a script or test that calls the real code to verify the key fact. Include the observed output.
6. For a large change or one with widespread effects, use `arena`. Ask more than one model the same question and combine their findings.

## What to hand back

- **Changed behavior.** Explain what changed, including behavior that is not obvious from the diff.
- **Key safety fact.** State it, report the level of evidence you reached, and show the proof. If you could not prove the fact, mark it unproven.
- **Risks.** For each risk, explain the failure, cite the `file:line`, estimate likelihood and cost, and say how to check it. Include the proof for the risks that matter.
- **Risks ruled out.** Name the cases you checked and why they cannot fail as suspected.
- **Before you merge.** Give the least costly test or reproduction that catches the actual bug, including the script you wrote.

Apply `unslop` to the report. Cite the real code and remove private information before sharing the report publicly.

Return the report with the key safety fact either proven or marked unproven.
