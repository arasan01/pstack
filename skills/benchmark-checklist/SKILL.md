---
name: benchmark-checklist
description: "Vet a perf measurement (limiter, tuning, limits, errors, repeatability, relevance, and whether the work happened) before you report or act on it. Use when you run a benchmark or report a speedup or regression you measured."
---

# Benchmark checklist

Use this checklist when you produce a performance number for a PR comparison, a regression claim, a hillclimb measurement script, or a choice between libraries or configurations. Answer each question with evidence from a run rather than assumptions about the code.

If the user asks for a rough estimate, one run is enough. Check questions 4 and 7 and report that you ran it once. Skip the other questions unless the result looks wrong. Do not use a rough estimate to choose between options.

## Before you run anything

- Write the claim you expect to report, such as "export is 30% faster at p50 on the 60k-row dataset". Use the questions below to test that claim.
- Read the measurement script. Note what it times, counts, and ignores.
- Check the load average with `uptime` and the core count with `nproc`. If the machine is busy, identify what is running. If you cannot stop that work, alternate runs between the options so both face the same background load. Say so in the report.

## The questions

1. **Why not double?** Identify the limiter. Profile in a separate run and exclude it from the reported measurements because profilers and tracers slow the work down. Use CPU per process (`top`, `pidstat`), a runtime profiler (`node --cpu-prof`, `py-spy`, `perf`), I/O wait, and syscall counts (`strace -c` on Linux). Find the source code responsible for the hot spot. Check the load generator as well. If it saturates first, you measured the load generator. If a change did not affect the result, identify the limiter before concluding that the change did not help.
2. **Was it tuned?** Run each option as it would run in production. Match release builds, flags and environment variables, batching and transaction settings, connection pools, and cache conditions to production. Use the same versions and data. If one option runs on defaults, you compared configurations, not implementations. If a setting limits performance, such as a commit per row, a debug build, or a missing index, tune the option and measure again before choosing a winner. If you cannot tune it, do not pick a winner from that run. A result limited to today's shipped settings still cannot settle which option the user should adopt.
3. **Did it break limits?** Do the arithmetic. Compare bytes per second with disk and network bandwidth, operations per second times cost per operation with your cores, and the time saved with the time the changed piece took. Removing a piece that takes 10% of the run can make the run at most about 11% faster. A result past a limit measured something other than the work, such as a cache, a no-op, or a bug.
4. **Did it error?** Count failures and non-success responses. Check that the outputs are correct, not just present. Rejections are often fast, and timeouts and retries are slow. If the script does not count errors, add the count.
5. **Does it reproduce?** Run each option at least 5 times. Alternate the order (A, B, A, B, and so on) so warmup, lazy initialization, caches, and drift favor neither option. Report the median and range. A gap smaller than the run-to-run variation is no measurable difference. If the result is close, use a rank-sum test or the measurement script's own statistics.
6. **Does it matter?** For each microbenchmark result, measure the end-to-end path the user waits on. Use realistic data sizes and concurrency. Report how much of the total time the microbenchmark represents. A helper that takes 1% of a request can make the request at most 1% faster, however fast the helper gets.
7. **Did it even happen?** Confirm the work ran inside the timed region. Check that the request reached the server, the rows were written, the bytes were read, and the code used the result. Lazy code and timeouts can produce numbers for work that never happened. Examples include generators that were never iterated over, promises that were never awaited, and results the JIT can discard.

## Report

- Lead with the verdict: faster, slower, no measurable difference, or inconclusive.
- Give the number with its unit, the run count, the range, and the limiter. For example, "p50 41 ms → 33 ms, median of 7 runs per side, range 32 to 35 ms after, bound by JSON parsing on one core."
- Report an inconclusive result if you claim a difference but cannot name the limiter, if one option ran untuned, or if you could not check questions 4 and 7. Name what you could not verify.
- Keep a PR body to one primary number. Link the runs, range, and limiter evidence.

## Other perf material

- Vet the **Perf issue** playbook's baseline before planning from it. Vet every subsequent measurement.
- Vet the **Hillclimb** playbook's measurement script before you freeze it. Once frozen, the script prints error and work counts so each decision to keep or revert a change checks questions 4 and 7.
