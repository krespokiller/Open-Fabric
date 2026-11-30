# OpenFabric benchmark report: E14 confirmatory campaign

Model `hf.co/bartowski/Qwen_Qwen3.5-9B-GGUF:Q4_K_M` at `http://localhost:12434/engines/v1`, temperature 0.2, max 8192 output tokens per call, at most 6 calls per run, 5 run(s) per cell, runtime docker. Started 2026-11-29T23:31:06.454Z. Harness commit `3ad821f`. Experiment hash `3b3adef503d66d97`.

**How to read it.** Every arm gets the same task, the same model, the same maximum number of calls and the same smoke-check feedback. A run stops when every check its arm can see passes, or when the budget runs out. The `tests` arm also sees the 8 public tests; the OpenFabric arms see them plus the piece, so `of-spec` versus `tests` isolates the value of the piece. All arms are judged by the same hidden HTTP suite on a fresh start; no model ever sees it. "Tokens per passed test" is total tokens divided by hidden tests passed, summed over runs. "Runs passing both suites" counts the runs that pass every test of both hidden suites. Both hidden suites also judge the state after every attempt, only to be recorded (never shown to the model): "Correct at the first attempt" counts the runs whose state after attempt 1 passes every test of both suites. The final judgement on a fresh build stays the primary metric. "Second hidden suite passed" comes from an independent suite (tests X01 onward) written from the task alone, without seeing the piece or the primary suite; it checks that the result does not depend on who wrote the judge.

## django

| Arm | Runs | Hidden tests passed | Second hidden suite passed | Runs passing both suites | Input tokens | Output tokens | Total tokens | Tokens per passed test | Model calls | Minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| kit-bare.cart | 5 | 100.0 ± 0.0% | 100.0 ± 0.0% | 5/5 | 3,228 ± 0 | 1,065 ± 214 | 4,293 ± 214 | 204 | 1.0 ± 0.0 | 3.7 ± 0.6 |
| kit-tests.cart | 5 | 100.0 ± 0.0% | 100.0 ± 0.0% | 5/5 | 3,465 ± 0 | 989 ± 113 | 4,454 ± 113 | 212 | 1.0 ± 0.0 | 3.7 ± 0.6 |
| kit-bare.discount | 5 | 100.0 ± 0.0% | 100.0 ± 0.0% | 5/5 | 3,202 ± 0 | 1,178 ± 172 | 4,380 ± 172 | 209 | 1.0 ± 0.0 | 3.8 ± 0.7 |
| kit-tests.discount | 5 | 100.0 ± 0.0% | 100.0 ± 0.0% | 5/5 | 3,439 ± 0 | 888 ± 25 | 4,327 ± 25 | 206 | 1.0 ± 0.0 | 3.7 ± 0.7 |
| kit-bare.ledger | 5 | 100.0 ± 0.0% | 100.0 ± 0.0% | 5/5 | 3,251 ± 0 | 635 ± 40 | 3,886 ± 40 | 185 | 1.0 ± 0.0 | 3.5 ± 0.7 |
| kit-tests.ledger | 5 | 100.0 ± 0.0% | 100.0 ± 0.0% | 5/5 | 3,488 ± 0 | 668 ± 35 | 4,156 ± 35 | 198 | 1.0 ± 0.0 | 3.7 ± 0.3 |
| kit-bare.signature | 5 | 90.5 ± 13.0% | 83.8 ± 20.4% | 2/5 | 3,264 ± 0 | 969 ± 133 | 4,233 ± 133 | 223 | 1.0 ± 0.0 | 3.7 ± 0.7 |
| kit-tests.signature | 5 | 81.0 ± 10.6% | 68.5 ± 15.5% | 0/5 | 22,243 ± 5,797 | 28,683 ± 11,834 | 50,926 ± 17,107 | 2,996 | 5.4 ± 1.3 | 21.1 ± 6.3 |
| kit-bare.webhook | 5 | 99.0 ± 2.1% | 96.9 ± 4.2% | 3/5 | 3,319 ± 0 | 1,050 ± 318 | 4,369 ± 318 | 210 | 1.0 ± 0.0 | 3.8 ± 0.5 |
| kit-tests.webhook | 5 | 99.0 ± 2.1% | 98.5 ± 3.4% | 4/5 | 3,556 ± 0 | 852 ± 67 | 4,408 ± 67 | 212 | 1.0 ± 0.0 | 4.2 ± 0.6 |

**Correct at the first attempt** (the hidden suites judged the state after attempt 1, so every arm is scored with the same number of calls; the model never sees this judgement)

| Arm | Correct at the first attempt |
| --- | --- |
| kit-bare.cart | 5 of 5 |
| kit-tests.cart | 5 of 5 |
| kit-bare.discount | 5 of 5 |
| kit-tests.discount | 5 of 5 |
| kit-bare.ledger | 5 of 5 |
| kit-tests.ledger | 5 of 5 |
| kit-bare.signature | 2 of 5 |
| kit-tests.signature | 0 of 5 |
| kit-bare.webhook | 3 of 5 |
| kit-tests.webhook | 4 of 5 |

## nextjs

| Arm | Runs | Hidden tests passed | Second hidden suite passed | Runs passing both suites | Input tokens | Output tokens | Total tokens | Tokens per passed test | Model calls | Minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| kit-bare.cart | 5 | 99.0 ± 2.1% | 99.2 ± 1.7% | 4/5 | 6,403 ± 2,719 | 1,827 ± 615 | 8,231 ± 3,302 | 396 | 1.6 ± 0.5 | 4.4 ± 1.6 |
| kit-tests.cart | 5 | 100.0 ± 0.0% | 100.0 ± 0.0% | 5/5 | 10,582 ± 7,912 | 4,588 ± 4,376 | 15,170 ± 11,809 | 722 | 2.2 ± 1.3 | 6.0 ± 2.4 |
| kit-bare.discount | 5 | 99.0 ± 2.1% | 98.5 ± 3.4% | 4/5 | 3,384 ± 0 | 1,239 ± 427 | 4,623 ± 427 | 222 | 1.0 ± 0.0 | 3.8 ± 0.6 |
| kit-tests.discount | 5 | 98.1 ± 2.6% | 96.9 ± 4.2% | 3/5 | 5,312 ± 3,781 | 4,989 ± 6,853 | 10,300 ± 10,619 | 500 | 1.4 ± 0.9 | 5.6 ± 4.1 |
| kit-bare.ledger | 5 | 100.0 ± 0.0% | 100.0 ± 0.0% | 5/5 | 3,438 ± 0 | 690 ± 84 | 4,128 ± 84 | 197 | 1.0 ± 0.0 | 2.9 ± 0.9 |
| kit-tests.ledger | 5 | 100.0 ± 0.0% | 100.0 ± 0.0% | 5/5 | 3,675 ± 0 | 676 ± 59 | 4,351 ± 59 | 207 | 1.0 ± 0.0 | 3.2 ± 0.8 |
| kit-bare.signature | 5 | 89.5 ± 14.4% | 82.3 ± 19.0% | 0/5 | 3,445 ± 0 | 986 ± 207 | 4,431 ± 207 | 236 | 1.0 ± 0.0 | 3.5 ± 1.0 |
| kit-tests.signature | 5 | 85.7 ± 13.0% | 75.4 ± 19.0% | 0/5 | 16,351 ± 11,566 | 21,098 ± 19,170 | 37,449 ± 30,480 | 2,080 | 4.0 ± 2.7 | 14.8 ± 10.0 |
| kit-bare.webhook | 5 | 99.0 ± 2.1% | 98.5 ± 3.4% | 4/5 | 3,537 ± 0 | 899 ± 62 | 4,436 ± 62 | 213 | 1.0 ± 0.0 | 3.4 ± 0.9 |
| kit-tests.webhook | 5 | 100.0 ± 0.0% | 100.0 ± 0.0% | 5/5 | 3,774 ± 0 | 1,072 ± 173 | 4,846 ± 173 | 231 | 1.0 ± 0.0 | 3.6 ± 0.7 |

**Correct at the first attempt** (the hidden suites judged the state after attempt 1, so every arm is scored with the same number of calls; the model never sees this judgement)

| Arm | Correct at the first attempt |
| --- | --- |
| kit-bare.cart | 2 of 5 |
| kit-tests.cart | 2 of 5 |
| kit-bare.discount | 4 of 5 |
| kit-tests.discount | 3 of 5 |
| kit-bare.ledger | 5 of 5 |
| kit-tests.ledger | 5 of 5 |
| kit-bare.signature | 0 of 5 |
| kit-tests.signature | 0 of 5 |
| kit-bare.webhook | 4 of 5 |
| kit-tests.webhook | 5 of 5 |

## All stacks combined

| Arm | Runs | Hidden tests passed | Second hidden suite passed | Runs passing both suites | Input tokens | Output tokens | Total tokens | Tokens per passed test | Model calls | Minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| kit-bare.cart | 10 | 99.5 ± 1.5% | 99.6 ± 1.2% | 9/10 | 4,816 ± 2,467 | 1,446 ± 592 | 6,262 ± 3,029 | 300 | 1.3 ± 0.5 | 4.1 ± 1.2 |
| kit-tests.cart | 10 | 100.0 ± 0.0% | 100.0 ± 0.0% | 10/10 | 7,024 ± 6,473 | 2,788 ± 3,481 | 9,812 ± 9,689 | 467 | 1.6 ± 1.1 | 4.8 ± 2.1 |
| kit-bare.discount | 10 | 99.5 ± 1.5% | 99.2 ± 2.4% | 9/10 | 3,293 ± 96 | 1,208 ± 309 | 4,501 ± 333 | 215 | 1.0 ± 0.0 | 3.8 ± 0.6 |
| kit-tests.discount | 10 | 99.0 ± 2.0% | 98.5 ± 3.2% | 8/10 | 4,375 ± 2,707 | 2,938 ± 5,054 | 7,314 ± 7,748 | 352 | 1.2 ± 0.6 | 4.6 ± 3.0 |
| kit-bare.ledger | 10 | 100.0 ± 0.0% | 100.0 ± 0.0% | 10/10 | 3,345 ± 99 | 662 ± 69 | 4,007 ± 142 | 191 | 1.0 ± 0.0 | 3.2 ± 0.8 |
| kit-tests.ledger | 10 | 100.0 ± 0.0% | 100.0 ± 0.0% | 10/10 | 3,582 ± 99 | 672 ± 46 | 4,254 ± 112 | 203 | 1.0 ± 0.0 | 3.4 ± 0.6 |
| kit-bare.signature | 10 | 90.0 ± 13.0% | 83.1 ± 18.6% | 2/10 | 3,355 ± 95 | 977 ± 164 | 4,332 ± 194 | 229 | 1.0 ± 0.0 | 3.6 ± 0.8 |
| kit-tests.signature | 10 | 83.3 ± 11.5% | 71.9 ± 16.7% | 0/10 | 19,297 ± 9,167 | 24,890 ± 15,542 | 44,187 ± 24,361 | 2,525 | 4.7 ± 2.2 | 17.9 ± 8.6 |
| kit-bare.webhook | 10 | 99.0 ± 2.0% | 97.7 ± 3.7% | 7/10 | 3,428 ± 115 | 974 ± 230 | 4,402 ± 219 | 212 | 1.0 ± 0.0 | 3.6 ± 0.7 |
| kit-tests.webhook | 10 | 99.5 ± 1.5% | 99.2 ± 2.4% | 9/10 | 3,665 ± 115 | 962 ± 169 | 4,627 ± 262 | 221 | 1.0 ± 0.0 | 3.9 ± 0.7 |

of-code exists only for stacks that have a code piece, so its combined row covers fewer stacks.

## Slot arms: runs with every hidden test passing

In the kit arms the tool installs the reference service and the model writes one function (the slot). Any hidden failure therefore comes from that function. A run counts here only when both hidden suites pass in full. `kit-bare` sees the task and the slot contract; `kit-tests` also sees the public tests and their results.

| Stack | Slot | kit-bare correct | kit-tests correct | kit-bare calls | kit-tests calls | kit-bare tokens | kit-tests tokens |
| --- | --- | --- | --- | --- | --- | --- | --- |
| django | cart | 5/5 | 5/5 | 1.0 | 1.0 | 4,293 | 4,454 |
| django | discount | 5/5 | 5/5 | 1.0 | 1.0 | 4,380 | 4,327 |
| django | ledger | 5/5 | 5/5 | 1.0 | 1.0 | 3,886 | 4,156 |
| django | signature | 2/5 | 0/5 | 1.0 | 5.4 | 4,233 | 50,926 |
| django | webhook | 3/5 | 4/5 | 1.0 | 1.0 | 4,369 | 4,408 |
| nextjs | cart | 4/5 | 5/5 | 1.6 | 2.2 | 8,231 | 15,170 |
| nextjs | discount | 4/5 | 3/5 | 1.0 | 1.4 | 4,623 | 10,300 |
| nextjs | ledger | 5/5 | 5/5 | 1.0 | 1.0 | 4,128 | 4,351 |
| nextjs | signature | 0/5 | 0/5 | 1.0 | 4.0 | 4,431 | 37,449 |
| nextjs | webhook | 4/5 | 5/5 | 1.0 | 1.0 | 4,436 | 4,846 |

## How each run ended

| Cell | Visible checks passed | Budget exhausted | Model error | Final build failed |
| --- | --- | --- | --- | --- |
| django / kit-bare.cart | 5 | 0 | 0 | 0 |
| django / kit-tests.cart | 5 | 0 | 0 | 0 |
| django / kit-bare.discount | 5 | 0 | 0 | 0 |
| django / kit-tests.discount | 5 | 0 | 0 | 0 |
| django / kit-bare.ledger | 5 | 0 | 0 | 0 |
| django / kit-tests.ledger | 5 | 0 | 0 | 0 |
| django / kit-bare.signature | 5 | 0 | 0 | 0 |
| django / kit-tests.signature | 1 | 4 | 0 | 0 |
| django / kit-bare.webhook | 5 | 0 | 0 | 0 |
| django / kit-tests.webhook | 5 | 0 | 0 | 0 |
| nextjs / kit-bare.cart | 5 | 0 | 0 | 0 |
| nextjs / kit-tests.cart | 5 | 0 | 0 | 0 |
| nextjs / kit-bare.discount | 5 | 0 | 0 | 0 |
| nextjs / kit-tests.discount | 5 | 0 | 0 | 0 |
| nextjs / kit-bare.ledger | 5 | 0 | 0 | 0 |
| nextjs / kit-tests.ledger | 5 | 0 | 0 | 0 |
| nextjs / kit-bare.signature | 5 | 0 | 0 | 0 |
| nextjs / kit-tests.signature | 2 | 3 | 0 | 0 |
| nextjs / kit-bare.webhook | 5 | 0 | 0 | 0 |
| nextjs / kit-tests.webhook | 5 | 0 | 0 | 0 |

## Environment and integrity

- Machine: win32/x64, 12 CPUs (AMD Ryzen 5 2600 Six-Core Processor            ), 16 GB RAM, Node v22.19.0
- SHA-256 of suites/lib.mjs: `feb64edbfa3f1620c62be91e4b22086a8a302c5eff9b125070f13b6f291671ed`
- SHA-256 of suites/smoke.mjs: `be6692967eac9a9bc5549076bbf6fc735a8631006bce47bdf9784d098f6eb5e4`
- SHA-256 of suites/public.mjs: `a643785315a1f329e6a5b5f2b4cf4bf177b1024825534bbf198e0b05940b7f28`
- SHA-256 of suites/hidden.mjs: `b920e1d49632fdf9024eb4bdfa274af02303a3eede7502ca18ad0e68ad915b9f`
- SHA-256 of suites/hidden2.mjs: `1e3d4f037597bdea62ec779984fb8b8fdf0b1452b0d16fbd70c01f72d691ed8b`
- The hidden suite was written before any model run and must not change between runs that are compared. Compare the hashes above across reports.
- Raw data: `runs/*/metrics.json` (numbers), `runs/*/transcript.jsonl` (every prompt and answer), `runs/*/workspace` (the code each run produced).
