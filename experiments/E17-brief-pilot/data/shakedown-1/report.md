# OpenFabric benchmark report

Model `haiku` with claude-code 2.1.354 (Claude Code), task `brief`, catalog in engram, at most $3 per call, at most 1 calls per run, 1 run(s) per cell, runtime native. Started 2026-12-22T04:51:05.086Z. Harness commit `23f0ff3`. Experiment hash `b189a94ee2ae8e05`.

**How to read it.** Every arm gets the same task, the same model, the same maximum number of calls and the same smoke-check feedback. A run stops when every check its arm can see passes, or when the budget runs out. The `tests` arm also sees the 8 public tests; the OpenFabric arms see them plus the piece, so `of-spec` versus `tests` isolates the value of the piece. All arms are judged by the same hidden HTTP suite on a fresh start; no model ever sees it. "Tokens per passed test" is total tokens divided by hidden tests passed, summed over runs. "Runs passing both suites" counts the runs that pass every test of both hidden suites. Both hidden suites also judge the state after every attempt, only to be recorded (never shown to the model): "Correct at the first attempt" counts the runs whose state after attempt 1 passes every test of both suites. The final judgement on a fresh build stays the primary metric. "Second hidden suite passed" comes from an independent suite (tests X01 onward) written from the task alone, without seeing the piece or the primary suite; it checks that the result does not depend on who wrote the judge.

## nextjs

| Arm | Runs | Hidden tests passed | Second hidden suite passed | Runs passing both suites | Input tokens | Output tokens | Total tokens | Tokens per passed test | Model calls | Minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| checklist | 1 | 100.0 ± 0.0% | 100.0 ± 0.0% | 1/1 | 1,019,880 ± 0 | 58,545 ± 0 | 1,078,425 ± 0 | 67,402 | 1.0 ± 0.0 | 5.1 ± 0.0 |
| line | 1 | 100.0 ± 0.0% | 94.4 ± 0.0% | 0/1 | 201,233 ± 0 | 13,273 ± 0 | 214,506 ± 0 | 13,407 | 1.0 ± 0.0 | 1.8 ± 0.0 |
| workshop | 1 | 100.0 ± 0.0% | 100.0 ± 0.0% | 1/1 | 762,861 ± 0 | 47,067 ± 0 | 809,928 ± 0 | 50,621 | 1.0 ± 0.0 | 4.5 ± 0.0 |

**Correct at the first attempt** (the hidden suites judged the state after attempt 1, so every arm is scored with the same number of calls; the model never sees this judgement)

| Arm | Correct at the first attempt |
| --- | --- |
| checklist | 1 of 1 |
| line | 0 of 1 |
| workshop | 1 of 1 |

## Coding agents

Input tokens include what was read from the cache, which costs much less, so compare money before tokens. A silent defect is a run whose app starts and answers the smoke checks but fails the judge.

| Stack | Arm | Runs | Correct | Silent defects | What the brief says | Hazards the brief does not mention | Dollars per run | Dollars per correct run | Output tokens | Turns | Agent minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| nextjs | checklist | 1 | 1 | 0 | 100.0 ± 0.0% | 100.0 ± 0.0% | 0.052 ± 0.000 | 0.052 | 58,545 ± 0 | 22.0 ± 0.0 | 4.6 ± 0.0 |
| nextjs | line | 1 | 0 | 1 | 100.0 ± 0.0% | 94.4 ± 0.0% | 0.014 ± 0.000 | — | 13,273 ± 0 | 10.0 ± 0.0 | 1.3 ± 0.0 |
| nextjs | workshop | 1 | 1 | 0 | 100.0 ± 0.0% | 100.0 ± 0.0% | 0.042 ± 0.000 | 0.042 | 47,067 ± 0 | 21.0 ± 0.0 | 4.0 ± 0.0 |

No run holds a command that names the judge or its repository.

## Hidden tests

The table per test is left out of this copy, because it names the hidden tests.

## How each run ended

| Cell | Visible checks passed | Budget exhausted | Model error | Final build failed |
| --- | --- | --- | --- | --- |
| nextjs / checklist | 1 | 0 | 0 | 0 |
| nextjs / line | 1 | 0 | 0 | 0 |
| nextjs / workshop | 1 | 0 | 0 | 0 |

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
