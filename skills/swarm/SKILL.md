---
name: swarm
description: "Split independent work across agents, run a race, or check several targets and return one report. Use for /skill:swarm or 'swarm this'. Use arena to combine competing solutions into one artifact."
---

# Swarm

The coordinator tracks coverage and returns one result. Workers finish their assigned slice without starting another swarm. Follow `skill:poteto-mode` for native delegation and permissions.

## Phase A: Frame

Define the outcome and what evidence would establish it. Pick the assignment pattern before dispatch:

- **Coverage:** Give each required target an owner. Checking four packages means four results, even if three packages share one worker.
- **Race:** Give workers the same goal. Choose `first pass` for the first independently verified success, `rank all` for an ordered comparison, or `best-of` for one winner against stated criteria. A quick reply is not a pass.
- **Mixed:** Track each race inside its coverage target. One successful target cannot stand in for another.

Resolve shared prerequisites first. Give each writer disjoint files or an isolated checkout. Two branches in one working directory do not isolate writes. Leave shared integration to one owner.

## Phase B: Fan out

Dispatch independent assignments in one `task` call within native limits. Put shared constraints in `context`. Give each worker its target, relevant sources, permitted actions, stopping point, and required evidence. For commit comparisons, supply the exact revisions. For measurements, specify the unit, sample count, and run order.

Ask for `PASS`, `ISSUES`, or `BLOCKED` per target with a source or observed result. Workers report the revisions and method used when specified. Continue independent work while results arrive.

## Phase C: Aggregate

Match each result to its assigned target and revision. Inspect the evidence. If a revision or method is missing, request one corrected result. If a worker drops out, reassign the uncovered work or finish it inline when permitted. Never count a missing result as a pass.

Resolve conflicting findings against the same input and revision. If they differ, identify which result applies to the requested target. If the conflict remains, report it rather than counting votes.

For `first pass`, stop unnecessary work after verifying the winner. For other races, account for every entrant before ranking. Confirm all writers have stopped or keep their outputs isolated before integration. Check the combined result where slices interact.

## Phase D: Report

Lead with the overall outcome and any coverage gaps. Use a table when comparing targets. Name each proven issue once, cite its evidence, and distinguish blocked checks from failures. For a race, include the selection rule and any dropouts that affected the decision.
