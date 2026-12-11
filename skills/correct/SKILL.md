---
name: correct
description: "Find repeated agent mistakes in this repo and prevent them through architecture, types, lint, or tests. Prove each check fails on a real past mistake. Use for /skill:correct or when the operator corrects you."
---

# Correct

When the operator corrects agents for the same mistakes, change the repository so agents cannot repeat them.

Assume every contributor is an agent that sees only the files it opens, copies the nearest example, and takes the shortest path that compiles. Make the change that looks right from one file correct for the whole repository.

## Find the mistake classes

Start with the operator's correction or the requested area and period. For a general review, start with recent changes in this repo. Read relevant commits, reverts, review comments, agent instructions, and comments that explain workarounds. For a review-only request, report the evidence and proposed enforcement without changing files.

Group mistakes by the rule they violate, not by similar wording. Cite two independent instances before counting a recurring class. A patch, its review comment, and its revert describe one mistake. A later patch that repeats it counts again. Check whether the rule still applies and find a valid use the proposed check must allow.

If history is missing, name the records you could check. Don't invent a second incident. If no class qualifies, stop the general review. A direct operator correction still needs the [rule table](#keep-the-rule-table) procedure below.

## Fix each class at the highest level that works

1. **Eliminate the mistake through architecture.** Give each piece of state one owner and each task one supported method. Hide internals so incorrect imports fail. Replace lists that need manual synchronization with one authoritative list. Delete obsolete methods and dead code that an agent might copy.
2. **Use types to make invalid states impossible to express.** If incorrect code still compiles, add a lint or CI check. The error must name the file, type, or function to use instead. If the pattern is already common, fail only when a change adds more instances.
3. **Test the behavior.** Fix or delete tests that pass when the behavior breaks or fail when only the internals change.
4. **Write docs or agent rules last, and only for judgment calls.** Skipping prose instructions does not cause a check to fail.

## Fix and prove

Fix the most frequent classes first. Keep each class in a separate commit when commits are authorized. Put exceptions on the offending line and include a reason, an expiry date, and a human's approval.

1. In isolation, replay the smallest relevant part of the offending change against the new enforcement. Record the original revision or review and the command. Never restore old code over the user's work.
2. Check that the command rejects the original mistake for the intended reason. A missing dependency or an unrelated compiler error proves nothing. Run the same check on the fix and the valid use. For example, a rule against private imports across packages must still allow imports within the owning package.
3. Run the same command locally and in CI. If the original case cannot be recovered or CI cannot run, report the missing proof. After an interruption, match each result to its revision before reusing it.

## Keep the rule table

Keep a table in the agent instruction file that pairs each rule with its enforcement. When the operator corrects you, fix the mistake and add the rule. If the rule already exists and nothing enforces it, treat the mistake as a repeat. Fix it at the highest level that works in the same change. Remove a rule once the mistake it describes cannot happen.

Report each class, its independent examples, the level you chose, and why a higher level did not work. Cite the rejection and passing results separately. Distinguish a documented judgment call from a mistake the repository now prevents.
