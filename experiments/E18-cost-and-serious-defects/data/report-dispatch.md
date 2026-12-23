# OpenFabric benchmark report

Model `haiku` with claude-code 2.1.355 (Claude Code), task `dispatch`, catalog in engram, at most $3 per call, at most 1 calls per run, 1 run(s) per cell, runtime native. Started 2026-12-22T17:42:00.896Z. Harness commit `2115ccd`. Experiment hash `c44c7358047540e2`.

**How to read it.** Every arm gets the same task, the same model, the same maximum number of calls and the same smoke-check feedback. A run stops when every check its arm can see passes, or when the budget runs out. The `tests` arm also sees the 8 public tests; the OpenFabric arms see them plus the piece, so `of-spec` versus `tests` isolates the value of the piece. All arms are judged by the same hidden HTTP suite on a fresh start; no model ever sees it. "Tokens per passed test" is total tokens divided by hidden tests passed, summed over runs. "Runs passing both suites" counts the runs that pass every test of both hidden suites. Both hidden suites also judge the state after every attempt, only to be recorded (never shown to the model): "Correct at the first attempt" counts the runs whose state after attempt 1 passes every test of both suites. The final judgement on a fresh build stays the primary metric. "Second hidden suite passed" comes from an independent suite (tests X01 onward) written from the task alone, without seeing the piece or the primary suite; it checks that the result does not depend on who wrote the judge.

## nextjs

| Arm | Runs | Hidden tests passed | Second hidden suite passed | Runs passing both suites | Input tokens | Output tokens | Total tokens | Tokens per passed test | Model calls | Minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| line | 11 | 100.0 ± 0.0% | 90.1 ± 4.5% | 0/11 | 1,041,704 ± 374,792 | 49,743 ± 4,960 | 1,091,447 ± 378,053 | 64,203 | 1.0 ± 0.0 | 4.7 ± 0.5 |
| line-gauge | 11 | 100.0 ± 0.0% | 100.0 ± 0.0% | 11/11 | 1,021,236 ± 297,976 | 43,753 ± 5,409 | 1,064,989 ± 297,662 | 62,646 | 1.0 ± 0.0 | 5.1 ± 0.5 |
| workshop | 11 | 100.0 ± 0.0% | 90.5 ± 4.7% | 0/11 | 963,114 ± 314,838 | 51,008 ± 6,534 | 1,014,122 ± 317,263 | 59,654 | 1.0 ± 0.0 | 4.7 ± 0.4 |
| workshop-gauge | 11 | 100.0 ± 0.0% | 100.0 ± 0.0% | 11/11 | 740,831 ± 216,702 | 41,426 ± 4,167 | 782,257 ± 217,053 | 46,015 | 1.0 ± 0.0 | 4.8 ± 0.4 |

**Correct at the first attempt** (the hidden suites judged the state after attempt 1, so every arm is scored with the same number of calls; the model never sees this judgement)

| Arm | Correct at the first attempt |
| --- | --- |
| line | 0 of 11 |
| line-gauge | 11 of 11 |
| workshop | 0 of 11 |
| workshop-gauge | 11 of 11 |

## Coding agents

Input tokens include what was read from the cache, which costs much less, so compare money before tokens. A silent defect is a run whose app starts and answers the smoke checks but fails the judge.

| Stack | Arm | Runs | Correct | Silent defects | What the brief says | Hazards the brief does not mention | Dollars per run | Dollars per correct run | Output tokens | Turns | Agent minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| nextjs | line-gauge | 11 | 11 | 0 | 100.0 ± 0.0% | 100.0 ± 0.0% | 0.044 ± 0.005 | 0.044 | 43,753 ± 5,409 | 35.1 ± 9.0 | 4.2 ± 0.5 |
| nextjs | line | 11 | 0 | 11 | 100.0 ± 0.0% | 90.1 ± 4.5% | 0.048 ± 0.007 | — | 49,743 ± 4,960 | 31.4 ± 7.3 | 3.8 ± 0.4 |
| nextjs | workshop-gauge | 11 | 11 | 0 | 100.0 ± 0.0% | 100.0 ± 0.0% | 0.038 ± 0.004 | 0.038 | 41,426 ± 4,167 | 25.5 ± 8.0 | 3.9 ± 0.4 |
| nextjs | workshop | 11 | 0 | 11 | 100.0 ± 0.0% | 90.5 ± 4.7% | 0.046 ± 0.006 | — | 51,008 ± 6,534 | 27.5 ± 5.6 | 3.8 ± 0.4 |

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
