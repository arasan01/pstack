---
name: benchmark-checklist
description: "Vet a perf measurement (limiter, tuning, limits, errors, repeatability, relevance, and whether the work happened) before you report or act on it. Use when you run a benchmark or report a speedup or regression you measured."
---

# Benchmark checklist

Use this checklist when you produce a performance number for a PR comparison, a regression claim, a hillclimb measurement script, or a choice between libraries or configurations. Answer each question with evidence from a run rather than assumptions about the code.

If the user asks for a rough estimate, one run is enough. Check questions 4 and 7 and report that you ran it once. Skip the other questions unless the result looks wrong. Do not use a rough estimate to choose between options.

## Before you run anything

- State the decision and the smallest difference that would change it. For example, "Adopt B if median export time falls by at least 10% on 60,000 rows without increasing errors."
- Read the measurement script. Note what it times, counts, and ignores. Decide whether startup and cache population belong in the measurement. Measure cold and warm paths separately.
- Check background load with `uptime` where available. Use `nproc` on Linux or `sysctl -n hw.logicalcpu` on macOS. Account for CPU quotas in containers. If the machine is busy, identify the competing work. Never stop someone else's job. Balance the run order and report the interference.

## The questions

1. **Why not double?** Identify the limiter. Profile in a separate run and exclude it from the reported measurements because profilers and tracers slow the work down. Use CPU per process (`top`, `pidstat`), a runtime profiler (`node --cpu-prof`, `py-spy`, `perf`), I/O wait, and syscall counts (`strace -c` on Linux). Find the source code responsible for the hot spot. Check the load generator as well. If it saturates first, you measured the load generator. If a change did not affect the result, identify the limiter before concluding that the change did not help.
2. **Was it tuned?** Run each option as it would run in production. Match release builds, flags and environment variables, batching and transaction settings, connection pools, and cache conditions to production. Use the same versions and data. If one option runs on defaults, you compared configurations, not implementations. If a setting limits performance, such as a commit per row, a debug build, or a missing index, tune the option and measure again before choosing a winner. If you cannot tune it, do not pick a winner from that run. A result limited to today's shipped settings still cannot settle which option the user should adopt.
3. **Did it break limits?** Compare bytes per second with available bandwidth and CPU seconds per second with available cores. If a serial step takes 10 ms of a 100 ms request, removing it saves at most 10% of elapsed time. With all else fixed, that raises serial throughput by at most about 11%. Investigate larger gains before reporting them.
4. **Did it error?** Count attempts, successful completions, retries, timeouts, and failures. Check output values, not just presence. Add missing counters. A server that rejects half the requests may appear faster. Compare successful work at equivalent load and report the failure rate.
5. **Does it reproduce?** Run each option at least five times. Pair runs under comparable conditions and alternate which option goes first. Report each median and range. Examine the paired differences for drift and order effects. For close results, use the script's statistics if they respect the design, or estimate uncertainty across independent pairs. Thousands of requests in one run do not give thousands of independent runs. If the data still support both a meaningful gain and a loss, report an inconclusive result.
6. **Does it matter?** For each microbenchmark, measure the end-to-end path the user waits on. Use realistic input and concurrency. Report the fraction of elapsed time the helper accounts for. If only a scaled-down run is possible, limit the claim to that workload.
7. **Did it even happen?** Confirm the work ran inside the timed region. Check that the request reached the server, the rows were written, the bytes were read, and the code used the result. Lazy code and timeouts can produce numbers for work that never happened. Examples include generators that were never iterated over, promises that were never awaited, and results the JIT can discard.

## Report

- Lead with the verdict: faster, slower, no measurable difference, or inconclusive. Reserve "no measurable difference" for runs precise enough to rule out a difference that would change the decision. For a rough estimate, give the single observation without a comparative verdict.
- Give the metric, unit, run count, range, and limiter. For example, "Across seven runs per version, median export time fell from 41 ms (39 to 43) to 33 ms (32 to 35). JSON parsing saturated one core." Distinguish the median of run times from a percentile across requests.
- Report an inconclusive result if you claim a difference but cannot name the limiter, if one option ran untuned, or if you could not check questions 4 and 7. Name what you could not verify.
- Keep a PR body to one primary number. Link the runs, range, and limiter evidence.

## Other perf material

- Vet the **Perf issue** playbook's baseline before planning from it. Vet every subsequent measurement.
- Vet the **Hillclimb** playbook's measurement script before you freeze it. Once frozen, the script prints error and work counts so each decision to keep or revert a change checks questions 4 and 7.
