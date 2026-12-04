---
name: create-formal-verification-skill
description: "Generate a project-local skill that formally verifies the code where a bug costs the most and tests reach the least, in any language, with whichever verification tool fits. Use for /create-formal-verification-skill, \"model-check this race\", \"prove this invariant\", or when concurrency, retries, state machines, parsers, or unsafe code need more than tests."
---

# Create a formal verification skill

A test checks the cases someone wrote it to cover. Formal verification checks every case within a stated scope, such as every order of steps in a model, every input up to a bound, or every input. Choose the part of the repo where that coverage matters most, verify one property, and write a project-local skill so the next agent can check changes against that property. Assume the next agent has never seen your work and will read the skill while making a change. Give the user a result they can trust and act on without learning the verification language.

## Choose the target from the code

Answer from the codebase, and ask the user only what you cannot observe. If the user named an area or a bug, start there.

Look for a promise the code makes where breaking it would harm users and tests rarely exercise the failure case. Choose the strongest such target in the repo, not the easiest to verify.

## Let the question choose the tool

Choose the tool that answers the question at the lowest cost. Consider a model checker, a proof assistant, an SMT-backed verifier, or another tool. A model checker on a small model of the design usually fits questions about whether events can occur in an invalid order. TLA+ is the default for that check, regardless of the implementation language. A verifier that runs on the code usually fits properties that must hold for every input. Examples include memory safety, overflow, and data-structure invariants. If no verifier supports the language, say so and run generated inputs against the real code instead of a hand-written model of the function. If the property must hold at every size and a bound is not enough, you may need a proof. Prefer a tool the repo's developers can install and run. Tell the user why you chose it.

## What makes it good

- **True to the code.** Point each part of the model or proof to code the reviewer can open. Model a step as indivisible only if the corresponding step is indivisible in the code. Use names from the repo.
- **Able to fail.** A check that you have never seen fail proves nothing. Show each property failing on a broken variant of the code it guards, such as a removed check or a reordered step.
- **Findings stay findings.** If the current code breaks the property, report the counterexample in the code's terms. Do not weaken the property or model to make the check pass. Edit product code only if the user asks you to.
- **Honest about scope.** Say what is verified, under which bounds and assumptions, and what is left out. A pass covers the model or the bound, not the whole system.
- **Readable without the tool.** State the property in one plain sentence and the harm in another. Describe a counterexample as a short sequence of steps in the code's terms.
- **Cheap to rerun.** One command, a reproducible tool version, and a run short enough that the next agent will use it on every relevant change.
- **Kept in step with the code.** Record the files and functions each check covers. Record the commit at which you last confirmed that the verification describes them. The next agent can use that commit to spot later changes that need another check.

## Generate the verify skill

Write a project-local skill. Its frontmatter must name the area and say when to use it. Without frontmatter, the skill never registers. Give the next agent enough information to identify changes to verified code, run the check, distinguish a bug from a modeling error, and update the verification for an intended change. Put the coverage record and sync commit in the skill. Tell the next agent to advance the sync commit only after confirming that the verification describes the code at the new commit. Use the repo's real commands, paths, and names. Leave no placeholders.

If the check is a TLA+ model, tell the next agent to read every result with the pstack [`/statechart`](../statechart/SKILL.md) skill. It shows each invariant violation the checker finds as its shortest path in plain words. When the check passes, `/statechart` draws a chart of how the system moves between states. Refer to `/statechart` by name. Its commands, options, and file paths change between releases and machines, so copy none of them into the generated skill or its scripts.

## Prove it before you hand off

Follow the generated skill once, as the next agent would, on a scratch change that breaks the property in the real code. The check must catch the break. Remove the scratch change and confirm that the check passes again or fails only on the findings you will report. Until the skill has run, it is a draft. If the check misses the break or a step does not run, fix the skill or verification, not the scratch change.

## Hand off

Tell the user what you verified, which tool you used and why, the bounds, what the check found in plain words, how to run it, and what it does not cover. Suggest a second target only if you found a close one. Point the user to `/maintain-formal-verification-skill` to update the verification after changes that did not recheck it.
