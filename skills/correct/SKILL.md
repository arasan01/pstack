---
name: correct
description: "Find the mistakes agents keep repeating in this repo and make each one impossible. Try architecture first, then types, then a lint whose error names the fix, then a test, and write docs last. Prove each check fails on a real past mistake. Repeat this each time the operator corrects you. Use for /correct."
---

# Correct

When the operator corrects agents for the same mistakes, change the repository so agents cannot repeat them.

Assume every contributor is an agent that sees only the files it opens, copies the nearest example, and takes the shortest path that compiles. Make the change that looks right from one file correct for the whole repository.

## Find the mistake classes

Read recent commits, reverts, review comments, agent instruction files, and comments that explain workarounds. Group similar mistakes. Count a class only after you find two instances.

## Fix each class at the highest level that works

1. **Eliminate the mistake through architecture.** Give each piece of state one owner and each task one supported method. Hide internals so incorrect imports fail. Replace lists that need manual synchronization with one authoritative list. Delete obsolete methods and dead code that an agent might copy.
2. **Use types to make invalid states impossible to express.** If incorrect code still compiles, add a lint or CI check. The error must name the file, type, or function to use instead. If the pattern is already common, fail only when a change adds more instances.
3. **Test the behavior.** Fix or delete tests that pass when the behavior breaks or fail when only the internals change.
4. **Write docs or agent rules last, and only for judgment calls.** Skipping prose instructions does not cause a check to fail.

## Fix and prove

Fix the most frequent classes now. Make one commit per class. Prove that each new check fails on a real past mistake. Run the same command locally and in CI. Put exceptions on the offending line and include a reason, an expiry date, and a human's approval.

## Keep the rule table

Keep a table in the agent instruction file that pairs each rule with its enforcement. When the operator corrects you, fix the mistake and add the rule. If the rule already exists and nothing enforces it, treat the mistake as a repeat. Fix it at the highest level that works in the same change. Remove a rule once the mistake it describes cannot happen.

Report each class, its evidence, the level you chose, and why a higher level did not work.
