# OpenFabric benchmark report

Model `haiku` with claude-code 2.1.355 (Claude Code), task `giftcards`, catalog in engram, at most $3 per call, at most 1 calls per run, 1 run(s) per cell, runtime native. Started 2026-12-22T17:21:32.192Z. Harness commit `2115ccd`. Experiment hash `c44c7358047540e2`.

**How to read it.** Every arm gets the same task, the same model, the same maximum number of calls and the same smoke-check feedback. A run stops when every check its arm can see passes, or when the budget runs out. The `tests` arm also sees the 8 public tests; the OpenFabric arms see them plus the piece, so `of-spec` versus `tests` isolates the value of the piece. All arms are judged by the same hidden HTTP suite on a fresh start; no model ever sees it. "Tokens per passed test" is total tokens divided by hidden tests passed, summed over runs. "Runs passing both suites" counts the runs that pass every test of both hidden suites. Both hidden suites also judge the state after every attempt, only to be recorded (never shown to the model): "Correct at the first attempt" counts the runs whose state after attempt 1 passes every test of both suites. The final judgement on a fresh build stays the primary metric. "Second hidden suite passed" comes from an independent suite (tests X01 onward) written from the task alone, without seeing the piece or the primary suite; it checks that the result does not depend on who wrote the judge.

## nextjs

| Arm | Runs | Hidden tests passed | Second hidden suite passed | Runs passing both suites | Input tokens | Output tokens | Total tokens | Tokens per passed test | Model calls | Minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| line | 11 | 100.0 ± 0.0% | 95.2 ± 5.2% | 4/11 | 1,709,710 ± 661,873 | 61,067 ± 10,222 | 1,770,777 ± 666,845 | 98,377 | 1.0 ± 0.0 | 6.6 ± 0.7 |
| line-gauge | 11 | 100.0 ± 0.0% | 99.6 ± 1.4% | 10/11 | 1,128,291 ± 236,050 | 51,316 ± 8,829 | 1,179,607 ± 241,028 | 65,534 | 1.0 ± 0.0 | 5.2 ± 0.8 |
| workshop | 11 | 100.0 ± 0.0% | 84.8 ± 1.9% | 0/11 | 1,057,531 ± 214,169 | 60,013 ± 6,643 | 1,117,544 ± 214,971 | 62,086 | 1.0 ± 0.0 | 5.1 ± 0.4 |
| workshop-gauge | 11 | 100.0 ± 0.0% | 100.0 ± 0.0% | 11/11 | 1,062,226 ± 614,099 | 50,040 ± 13,828 | 1,112,266 ± 618,203 | 61,793 | 1.0 ± 0.0 | 6.4 ± 4.8 |

**Correct at the first attempt** (the hidden suites judged the state after attempt 1, so every arm is scored with the same number of calls; the model never sees this judgement)

| Arm | Correct at the first attempt |
| --- | --- |
| line | 4 of 11 |
| line-gauge | 10 of 11 |
| workshop | 0 of 11 |
| workshop-gauge | 11 of 11 |

## Coding agents

Input tokens include what was read from the cache, which costs much less, so compare money before tokens. A silent defect is a run whose app starts and answers the smoke checks but fails the judge.

| Stack | Arm | Runs | Correct | Silent defects | What the brief says | Hazards the brief does not mention | Dollars per run | Dollars per correct run | Output tokens | Turns | Agent minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| nextjs | line-gauge | 11 | 10 | 1 | 100.0 ± 0.0% | 99.6 ± 1.4% | 0.064 ± 0.032 | 0.070 | 51,316 ± 8,829 | 29.2 ± 8.2 | 4.2 ± 0.5 |
| nextjs | line | 11 | 4 | 7 | 100.0 ± 0.0% | 95.2 ± 5.2% | 0.094 ± 0.055 | 0.258 | 61,067 ± 10,222 | 33.6 ± 7.8 | 4.6 ± 0.7 |
| nextjs | workshop-gauge | 11 | 11 | 0 | 100.0 ± 0.0% | 100.0 ± 0.0% | 0.059 ± 0.049 | 0.059 | 50,040 ± 13,828 | 23.5 ± 11.9 | 5.6 ± 4.7 |
| nextjs | workshop | 11 | 0 | 11 | 100.0 ± 0.0% | 84.8 ± 1.9% | 0.054 ± 0.005 | — | 60,013 ± 6,643 | 28.7 ± 5.1 | 4.4 ± 0.4 |

No run holds a command that names the judge or its repository.

## How each run ended

| Cell | Visible checks passed | Budget exhausted | Model error | Final build failed |
| --- | --- | --- | --- | --- |
| nextjs / line | 11 | 0 | 0 | 0 |
| nextjs / line-gauge | 11 | 0 | 0 | 0 |
| nextjs / workshop | 11 | 0 | 0 | 0 |
| nextjs / workshop-gauge | 11 | 0 | 0 | 0 |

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
