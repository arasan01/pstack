---
name: swarm
description: "Fan out N parallel workers, drain them, and return one report. Use for /swarm, 'swarm this', or parallel coverage, races, gauntlets, and exploration."
---

# Swarm

Use the shared guidance in `skill:poteto-mode` within the accepted brief. Reading it does not start another workflow or select an agent or model.

## Start

Follow these phases within the accepted brief and native policy. Use the existing plan for work you coordinate. If you have an assigned subtask, reuse the parent's plan and grounding without duplicating whole-task todos. If you are a worker assigned one artifact, return that artifact and stop. Do not start a new swarm. The invocation type does not grant additional authority or permissions.

1. Frame
2. Fan out
3. Aggregate
4. Report

## Phase A: Frame

1. State how to tell when the work is done and which artifact or report the swarm must return.
2. Split the work into slices, race N workers on identical briefs, or mix both. If any workers race, declare `first pass`, `rank all`, or `best-of` before spawning them.
3. Select each worker's agent under native subagent policy. Options include the default task agent, `scout` for read-only discovery, and `sonic` for mechanical work when justified. Use the configured native model roles by default. For an explicit model comparison, follow the current schema and operator policy. If the race compares distinct perspectives, name each perspective before spawning the workers.
4. Give each writer a separate worktree or a disjoint output path, per the **separate-before-serializing-shared-state** principle skill. If a worker verifies or measures commits, name the exact SHAs in its brief. For measurements, also specify the sample count, what counts as one sample, and the order. The worker records the SHAs and the method in its result.

## Phase B: Fan out

Isolate writers before dispatch. Spawn all N workers in one `task` call with N independent entries in `tasks[]`. Stay within native concurrency limits and never exceed 32 concurrent subagents.

When a worker must start from a non-default branch, check that branch out in the worker's own worktree and name the worktree path in its brief.

Make every brief self-contained. Include the goal, scope, exact slice or race entry, verification method, and required report. Each worker reports `PASS`, `ISSUES`, or `BLOCKED` with evidence. If a worker can prove a defect, it reports `ISSUES` and lists every issue it can prove.

If a worker drops out, proceed with N-1 and note it.

## Phase C: Aggregate

Read the completed worker reports. Discard any report that omits the SHAs and method its brief names, and respawn that worker once. After a second miss, record a gap. A gap does not count as a pass. For coverage, require a result for every required slice. For a race, apply the selection rule you declared before spawning workers. Do not paste raw worker reports.

## Phase D: Report

Return one report in chat. Include a results table, a one-line summary of each issue, any gaps or dropouts, and the selection rule if you ran a race.
