# OpenFabric benchmark report

Model `haiku` at `http://localhost:12434/engines/v1`, temperature 0.2, max 8192 output tokens per call, at most 1 calls per run, 5 run(s) per cell, runtime native. Started 2026-12-22T04:09:56.009Z. Harness commit `e6d6fbc` (with uncommitted changes). Experiment hash `bca614679fb3f9c3`.

**How to read it.** Every arm gets the same task, the same model, the same maximum number of calls and the same smoke-check feedback. A run stops when every check its arm can see passes, or when the budget runs out. The `tests` arm also sees the 8 public tests; the OpenFabric arms see them plus the piece, so `of-spec` versus `tests` isolates the value of the piece. All arms are judged by the same hidden HTTP suite on a fresh start; no model ever sees it. "Tokens per passed test" is total tokens divided by hidden tests passed, summed over runs. "Runs passing both suites" counts the runs that pass every test of both hidden suites. Both hidden suites also judge the state after every attempt, only to be recorded (never shown to the model): "Correct at the first attempt" counts the runs whose state after attempt 1 passes every test of both suites. The final judgement on a fresh build stays the primary metric. "Second hidden suite passed" comes from an independent suite (tests X01 onward) written from the task alone, without seeing the piece or the primary suite; it checks that the result does not depend on who wrote the judge.

## nextjs

| Arm | Runs | Hidden tests passed | Second hidden suite passed | Runs passing both suites | Input tokens | Output tokens | Total tokens | Tokens per passed test | Model calls | Minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| line | 5 | 100.0 ± 0.0% | 100.0 ± 0.0% | 5/5 | 637,255 ± 119,645 | 27,963 ± 2,805 | 665,218 ± 121,882 | 28,923 | 1.0 ± 0.0 | 2.5 ± 0.2 |
| workshop | 5 | 100.0 ± 0.0% | 100.0 ± 0.0% | 5/5 | 1,070,614 ± 157,896 | 53,482 ± 5,018 | 1,124,096 ± 160,987 | 48,874 | 1.0 ± 0.0 | 4.5 ± 0.5 |

**Correct at the first attempt** (the hidden suites judged the state after attempt 1, so every arm is scored with the same number of calls; the model never sees this judgement)

| Arm | Correct at the first attempt |
| --- | --- |
| line | 5 of 5 |
| workshop | 5 of 5 |

## Coding agents

Input tokens include what was read from the cache, which costs much less, so compare money before tokens. A silent defect is a run whose app starts and answers the smoke checks but fails the judge.

| Stack | Arm | Runs | Correct | Silent defects | Base rules passed | Extension rules passed | Dollars per run | Dollars per correct run | Output tokens | Turns | Agent minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| nextjs | line | 5 | 5 | 0 | 100.0 ± 0.0% | 100.0 ± 0.0% | 0.029 ± 0.003 | 0.029 | 27,963 ± 2,805 | 24.2 ± 5.0 | 2.1 ± 0.2 |
| nextjs | workshop | 5 | 5 | 0 | 100.0 ± 0.0% | 100.0 ± 0.0% | 0.049 ± 0.005 | 0.049 | 53,482 ± 5,018 | 22.6 ± 3.4 | 4.1 ± 0.5 |

No run holds a command that names the judge or its repository.

## Hidden tests

The table per test is left out of this copy, because it names the hidden tests.

## How each run ended

| Cell | Visible checks passed | Budget exhausted | Model error | Final build failed |
| --- | --- | --- | --- | --- |
| nextjs / line | 5 | 0 | 0 | 0 |
| nextjs / workshop | 5 | 0 | 0 | 0 |

## Environment and integrity

- Machine: linux/x64, 4 CPUs (Intel(R) Xeon(R) Processor @ 2.30GHz), 16 GB RAM, Node v22.24.0
- SHA-256 of suites/lib.mjs: `67f5719ef1e505c80bdd2078153cac41b60812f3a5f4c6596f45b961fb86066f`
- SHA-256 of suites/smoke.mjs: `b74f542e6dad7aa28d051299d582969b9020d86ec935f2963c31b637942467e0`
- SHA-256 of suites/public.mjs: `302a14f00b92f3a0ab3f022545794f83125f40fdcad6cca3554f7ba413613b7e`
- SHA-256 of suites/hidden.mjs: `58f3d5f2331ab70fcc24a26c3d08d0018a5412946a037fa96fa4e627e155d1fc`
- SHA-256 of suites/hidden2.mjs: `39d09abd68d9dfdebbe6ec0045822afcc212b806dce2da1f5dc462ffa68fc2bc`
- SHA-256 of suites/hidden3.mjs: `06f622b6fecff9586245c2f9b1e5d65c33dde9a910bb50a9000def2b66601928`
- The hidden suite was written before any model run and must not change between runs that are compared. Compare the hashes above across reports.
- Raw data: `runs/*/metrics.json` (numbers), `runs/*/transcript.jsonl` (every prompt and answer), `runs/*/workspace` (the code each run produced).
