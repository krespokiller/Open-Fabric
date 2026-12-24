# OpenFabric benchmark report

Model `haiku` with claude-code 2.1.355 (Claude Code), task `campsite`, catalog in engram, at most $3 per call, at most 1 calls per run, 4 run(s) per cell, runtime native. Started 2026-12-24T10:38:50.982Z. Harness commit `351275a`. Experiment hash `94d8c7c9512c5673`.

**How to read it.** Every arm gets the same task, the same model, the same maximum number of calls and the same smoke-check feedback. A run stops when every check its arm can see passes, or when the budget runs out. The `tests` arm also sees the 8 public tests; the OpenFabric arms see them plus the piece, so `of-spec` versus `tests` isolates the value of the piece. All arms are judged by the same hidden HTTP suite on a fresh start; no model ever sees it. "Tokens per passed test" is total tokens divided by hidden tests passed, summed over runs. "Runs passing both suites" counts the runs that pass every test of both hidden suites. Both hidden suites also judge the state after every attempt, only to be recorded (never shown to the model): "Correct at the first attempt" counts the runs whose state after attempt 1 passes every test of both suites. The final judgement on a fresh build stays the primary metric. "Second hidden suite passed" comes from an independent suite (tests X01 onward) written from the task alone, without seeing the piece or the primary suite; it checks that the result does not depend on who wrote the judge.

## nextjs

| Arm | Runs | Hidden tests passed | Second hidden suite passed | Runs passing both suites | Input tokens | Output tokens | Total tokens | Tokens per passed test | Model calls | Minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| workshop | 4 | 78.4 ± 1.7% | — | 0/4 | 1,084,788 ± 259,965 | 71,898 ± 4,330 | 1,156,686 ± 260,157 | 25,422 | 1.0 ± 0.0 | 5.5 ± 0.2 |
| workshop-answers | 4 | 82.8 ± 0.0% | — | 0/4 | 1,787,128 ± 642,804 | 86,763 ± 5,646 | 1,873,890 ± 643,395 | 39,039 | 1.0 ± 0.0 | 6.7 ± 0.4 |
| workshop-chosen | 4 | 82.8 ± 2.0% | — | 0/4 | 1,603,811 ± 599,815 | 84,363 ± 14,830 | 1,688,174 ± 614,189 | 35,170 | 1.0 ± 0.0 | 6.5 ± 1.3 |

**Correct at the first attempt** (the hidden suites judged the state after attempt 1, so every arm is scored with the same number of calls; the model never sees this judgement)

| Arm | Correct at the first attempt |
| --- | --- |
| workshop | 0 of 4 |
| workshop-answers | 0 of 4 |
| workshop-chosen | 0 of 4 |

## Coding agents

Input tokens include what was read from the cache, which costs much less, so compare money before tokens. A silent defect is a run whose app starts and answers the smoke checks but fails the judge.

| Stack | Arm | Runs | Correct | Silent defects | The exam | Dollars per run | Dollars per correct run | Output tokens | Turns | Agent minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| nextjs | workshop-answers | 4 | 0 | 4 | 82.8 ± 0.0% | 0.122 ± 0.039 | — | 86,763 ± 5,646 | 38.3 ± 8.5 | 6.3 ± 0.4 |
| nextjs | workshop-chosen | 4 | 0 | 4 | 82.8 ± 2.0% | 0.125 ± 0.075 | — | 84,363 ± 14,830 | 42.0 ± 5.6 | 6.0 ± 1.2 |
| nextjs | workshop | 4 | 0 | 4 | 78.4 ± 1.7% | 0.062 ± 0.004 | — | 71,898 ± 4,330 | 30.0 ± 5.1 | 5.1 ± 0.2 |

No run holds a command that names the judge or its repository.

## How each run ended

| Cell | Visible checks passed | Budget exhausted | Model error | Final build failed |
| --- | --- | --- | --- | --- |
| nextjs / workshop | 4 | 0 | 0 | 0 |
| nextjs / workshop-answers | 4 | 0 | 0 | 0 |
| nextjs / workshop-chosen | 4 | 0 | 0 | 0 |

## Environment and integrity

- Machine: linux/x64, 4 CPUs (Intel(R) Xeon(R) Processor @ 2.10GHz), 16 GB RAM, Node v22.24.0
- SHA-256 of suites/lib.mjs: `311679579c567375b59446a0eee9e4fd88206567896cc846530a9802e8e04840`
- SHA-256 of suites/smoke.mjs: `9f3a5b7748edac7ce2e0bcbf471520650dc4756a04a3935694950d1514e4ac40`
- SHA-256 of suites/public.mjs: `302a14f00b92f3a0ab3f022545794f83125f40fdcad6cca3554f7ba413613b7e`
- SHA-256 of suites/hidden.mjs: `58f3d5f2331ab70fcc24a26c3d08d0018a5412946a037fa96fa4e627e155d1fc`
- SHA-256 of suites/hidden2.mjs: `39d09abd68d9dfdebbe6ec0045822afcc212b806dce2da1f5dc462ffa68fc2bc`
- SHA-256 of suites/hidden3.mjs: `06f622b6fecff9586245c2f9b1e5d65c33dde9a910bb50a9000def2b66601928`
- SHA-256 of suites/brief.mjs: `2317f91fd29a179c848f6ab87942cb7ddc87411df2ca9642ecd1414cc8083a70`
- SHA-256 of suites/booking.mjs: `f774137864c792645fd39541b31843412630e5a47b30b403fe6f16e92fc10e7a`
- SHA-256 of suites/giftcards.mjs: `15aad2ea53b94914a1b40f094036d893485f329026eae6d58309deaadf255f4e`
- SHA-256 of suites/dispatch.mjs: `44ebff49ee84a46f13483d58f5dcd2f3a197b88c482b78cdc822176a01532ddc`
- The hidden suite was written before any model run and must not change between runs that are compared. Compare the hashes above across reports.
- Raw data: `runs/*/metrics.json` (numbers), `runs/*/transcript.jsonl` (every prompt and answer), `runs/*/workspace` (the code each run produced).
