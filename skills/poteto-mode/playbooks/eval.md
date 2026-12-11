### Eval

Decide whether a change to a skill or prompt improves the work. Skip a full experiment for a mechanical fix. Use only controls that can change the decision.

#### Decide what counts before running

1. Record the variants, tasks, models, checks, exclusion rules, and threshold for adoption. Pair each variant with the unchanged baseline on the same task and model. Use the production reasoning settings, including effort, for both runs unless the setting itself is the variable under study.
2. If the change could trigger on unrelated work, include a task where the skill should stay silent. For several edits, try the smallest useful subset or remove one clause at a time.
3. Define deterministic checks for observable behavior. Reserve a rubric of three to six criteria for judgments the checks cannot make. Keep both out of the candidate brief.

#### Keep each run independent

Give each candidate a fresh workspace with only its assigned version and the context a user would normally supply. Use ordinary project names. Remove clues about the experiment from paths, filenames, and prompts. Do not mention other candidates or ask which skills, files, or principles they used.

Write a natural user prompt per task. Pilot the baseline once. If every answer would pass or every answer would fail, revise the task and freeze the design again before collecting results.

Use `skill:arena` Phase B within the host's delegation limits. Give each paired run the same prompt. Record the actual model and disclose missing model diversity. If run-to-run variation could reverse the decision, run at least two independent trials per task, model, and version. Report the spread. Treat differences within that spread as inconclusive.

#### Verify what each candidate saw

Read only the authorized runs' available transcripts. Record the effective reasoning settings when available. If a pair differs unexpectedly or the settings cannot be verified, report the gap and do not attribute the difference to the prompt alone.

Distinguish instructions injected at startup from files the candidate opened. Check the resolved skill path and version against the assignment. Look for conflicting instructions when a run stalls or changes scope. Use tool records and the artifact, not self-reports. Flag missing records and access to Git history, other variants, or other runs. Report totals for all assigned runs, including dropouts, before showing results for runs that followed the protocol.

#### Grade the work

Run the deterministic checks first. If they settle the question, skip subjective judging. Otherwise follow `skill:arena` Phase C. Use one authorized read-only judge from a confirmed different vendor and model family than the coordinator. Never send project material outside its permitted environment. If no eligible judge can run, explain why. Your own scores do not count as independent judging. Neither kind of scoring replaces required correctness review.

Give the judge only the rubric and anonymized outputs. Strip model names, branch names, commit IDs, and agent notes. Use one scale for all outputs. For pairwise comparisons, present each pair in both orders without revealing the first verdict. Count reversals as ties. Check whether longer answers win regardless of quality.

Read every output yourself. Compare your scores with the judge's and explain disagreements. For prose or judgment calls, show the user blinded baseline and variant pairs.

**Reply:** State the change, checks, rubric, per-run results, and judge's verdict or reason for skipping it. Recommend adoption, a smaller change, or rejection. If the evidence cannot distinguish the variants, say what remains unresolved.
