# OpenFabric benchmark report

Model `haiku` with claude-code 2.1.354 (Claude Code), task `brief`, catalog in engram, at most $3 per call, at most 1 calls per run, 5 run(s) per cell, runtime native. Started 2026-12-22T05:02:42.485Z. Harness commit `8e7bd55`. Experiment hash `b189a94ee2ae8e05`.

**How to read it.** Every arm gets the same task, the same model, the same maximum number of calls and the same smoke-check feedback. A run stops when every check its arm can see passes, or when the budget runs out. The `tests` arm also sees the 8 public tests; the OpenFabric arms see them plus the piece, so `of-spec` versus `tests` isolates the value of the piece. All arms are judged by the same hidden HTTP suite on a fresh start; no model ever sees it. "Tokens per passed test" is total tokens divided by hidden tests passed, summed over runs. "Runs passing both suites" counts the runs that pass every test of both hidden suites. Both hidden suites also judge the state after every attempt, only to be recorded (never shown to the model): "Correct at the first attempt" counts the runs whose state after attempt 1 passes every test of both suites. The final judgement on a fresh build stays the primary metric. "Second hidden suite passed" comes from an independent suite (tests X01 onward) written from the task alone, without seeing the piece or the primary suite; it checks that the result does not depend on who wrote the judge.

## nextjs

| Arm | Runs | Hidden tests passed | Second hidden suite passed | Runs passing both suites | Input tokens | Output tokens | Total tokens | Tokens per passed test | Model calls | Minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| checklist | 5 | 100.0 ± 0.0% | 98.9 ± 2.5% | 4/5 | 979,611 ± 283,405 | 57,746 ± 4,165 | 1,037,357 ± 286,670 | 64,835 | 1.0 ± 0.0 | 5.0 ± 0.5 |
| line | 5 | 100.0 ± 0.0% | 94.4 ± 0.0% | 0/5 | 370,831 ± 97,081 | 17,460 ± 1,957 | 388,291 ± 98,802 | 24,268 | 1.0 ± 0.0 | 2.1 ± 0.2 |
| workshop | 5 | 100.0 ± 0.0% | 83.3 ± 37.3% | 4/5 | 684,429 ± 76,741 | 47,468 ± 5,801 | 731,897 ± 81,951 | 45,744 | 1.0 ± 0.0 | 5.2 ± 2.3 |

**Correct at the first attempt** (the hidden suites judged the state after attempt 1, so every arm is scored with the same number of calls; the model never sees this judgement)

| Arm | Correct at the first attempt |
| --- | --- |
| checklist | 4 of 5 |
| line | 0 of 5 |
| workshop | 4 of 5 |

## Coding agents

Input tokens include what was read from the cache, which costs much less, so compare money before tokens. A silent defect is a run whose app starts and answers the smoke checks but fails the judge.

| Stack | Arm | Runs | Correct | Silent defects | What the brief says | Hazards the brief does not mention | Dollars per run | Dollars per correct run | Output tokens | Turns | Agent minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| nextjs | checklist | 5 | 4 | 1 | 100.0 ± 0.0% | 98.9 ± 2.5% | 0.051 ± 0.006 | 0.064 | 57,746 ± 4,165 | 28.6 ± 6.1 | 4.4 ± 0.5 |
| nextjs | line | 5 | 0 | 5 | 100.0 ± 0.0% | 94.4 ± 0.0% | 0.019 ± 0.002 | — | 17,460 ± 1,957 | 17.0 ± 3.5 | 1.6 ± 0.2 |
| nextjs | workshop | 5 | 4 | 1 | 100.0 ± 0.0% | 83.3 ± 37.3% | 0.041 ± 0.005 | 0.051 | 47,468 ± 5,801 | 20.0 ± 4.9 | 3.6 ± 0.4 |

No run holds a command that names the judge or its repository.

## Hidden tests

The table per test is left out of this copy, because it names the hidden tests.

## How each run ended

| Cell | Visible checks passed | Budget exhausted | Model error | Final build failed |
| --- | --- | --- | --- | --- |
| nextjs / checklist | 5 | 0 | 0 | 0 |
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
- SHA-256 of suites/brief.mjs: `2317f91fd29a179c848f6ab87942cb7ddc87411df2ca9642ecd1414cc8083a70`
- The hidden suite was written before any model run and must not change between runs that are compared. Compare the hashes above across reports.
- Raw data: `runs/*/metrics.json` (numbers), `runs/*/transcript.jsonl` (every prompt and answer), `runs/*/workspace` (the code each run produced).
