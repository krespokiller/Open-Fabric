## experiments/E14-engine/data/confirmatory/runs.csv

100 runs; arms: kit-bare, kit-tests; stacks: django, nextjs; slots: cart, discount, ledger, signature, webhook.
Mean wall time per run: 5.3 min.
Not in this file: seed.

### Correct runs

| Arm | Runs | Correct | Rate | 95% Wilson | 95% Clopper-Pearson | With no correct run (one-sided 95%) |
| --- | --- | --- | --- | --- | --- | --- |
| kit-bare | 50 | 37 | 74.0% | 60.4% to 84.1% | 59.7% to 85.4% |  |
| kit-tests | 50 | 37 | 74.0% | 60.4% to 84.1% | 59.7% to 85.4% |  |
| all arms | 100 | 74 | 74.0% | 64.6% to 81.6% | 64.3% to 82.3% |  |

### Tokens and cost per correct run

| Arm | Tokens | Mean tokens per run | Cost per correct run |
| --- | --- | --- | --- |
| kit-bare | 235,036 | 4,701 | 6,352 (limits 5,069 to 8,682) |
| kit-tests | 701,939 | 14,039 | 18,971 (limits 10,630 to 32,755) |
| all arms | 936,975 | 9,370 | 12,662 (limits 8,218 to 19,225) |

Each limit holds with 95% confidence on its own; with few runs the bootstrap part of it is approximate. An arm with no correct runs has no estimate, no upper limit and no ratio against another arm.

### Hidden pass fraction (secondary, no verdict)

| Arm | Mean | 95% bootstrap interval |
| --- | --- | --- |
| kit-bare | 96.7% | 94.0% to 98.9% |
| kit-tests | 95.0% | 91.8% to 97.8% |
| all arms | 95.9% | 93.8% to 97.7% |

### Correct runs per stack

| Arm | Stack | Runs | Correct | 95% Wilson |
| --- | --- | --- | --- | --- |
| kit-bare | django | 25 | 20 | 60.9% to 91.1% |
| kit-bare | nextjs | 25 | 17 | 48.4% to 82.8% |
| kit-tests | django | 25 | 19 | 56.6% to 88.5% |
| kit-tests | nextjs | 25 | 18 | 52.4% to 85.7% |

### Gauge against judge

| Arm | Slot | Both pass | Gauge passes, judge fails | Gauge fails, judge passes | Both fail | False confidence | At least half |
| --- | --- | --- | --- | --- | --- | --- | --- |
| kit-bare | cart | 9 | 1 | 0 | 0 | 1 of 10, 10.0% (Wilson 1.8% to 40.4%; Clopper-Pearson 0.3% to 44.5%) | not shown |
| kit-bare | discount | 9 | 1 | 0 | 0 | 1 of 10, 10.0% (Wilson 1.8% to 40.4%; Clopper-Pearson 0.3% to 44.5%) | not shown |
| kit-bare | ledger | 10 | 0 | 0 | 0 | 0 of 10, 0.0% (Wilson 0.0% to 27.8%; Clopper-Pearson 0.0% to 30.8%) | not shown |
| kit-bare | signature | 2 | 8 | 0 | 0 | 8 of 10, 80.0% (Wilson 49.0% to 94.3%; Clopper-Pearson 44.4% to 97.5%) | not shown |
| kit-bare | webhook | 7 | 3 | 0 | 0 | 3 of 10, 30.0% (Wilson 10.8% to 60.3%; Clopper-Pearson 6.7% to 65.2%) | not shown |
| kit-tests | cart | 10 | 0 | 0 | 0 | 0 of 10, 0.0% (Wilson 0.0% to 27.8%; Clopper-Pearson 0.0% to 30.8%) | not shown |
| kit-tests | discount | 8 | 2 | 0 | 0 | 2 of 10, 20.0% (Wilson 5.7% to 51.0%; Clopper-Pearson 2.5% to 55.6%) | not shown |
| kit-tests | ledger | 10 | 0 | 0 | 0 | 0 of 10, 0.0% (Wilson 0.0% to 27.8%; Clopper-Pearson 0.0% to 30.8%) | not shown |
| kit-tests | signature | 0 | 3 | 0 | 7 | 3 of 3, 100.0% (Wilson 43.9% to 100.0%; Clopper-Pearson 29.2% to 100.0%) | not shown |
| kit-tests | webhook | 9 | 1 | 0 | 0 | 1 of 10, 10.0% (Wilson 1.8% to 40.4%; Clopper-Pearson 0.3% to 44.5%) | not shown |

False confidence is the share of gauge passes that the judge fails. These are final-state tables: the loop stops when the gauge passes, so they do not give sensitivity or specificity, and a rate is never moved from one arm to another.

### Run classes

| Arm | Delivered correct | Known failure | Silent defect | False rejection | Unclassified | Runs | Right decisions | Right-decision rate | 95% Wilson |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| kit-bare | 37 | 0 | 13 | 0 | 0 | 50 | 37 | 74.0% | 60.4% to 84.1% |
| kit-tests | 37 | 7 | 6 | 0 | 0 | 50 | 44 | 88.0% | 76.2% to 94.4% |

### Run classes per stack

| Arm | Stack | Delivered correct | Known failure | Silent defect | False rejection | Unclassified | Runs | Right decisions | Right-decision rate | 95% Wilson |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| kit-bare | django | 20 | 0 | 5 | 0 | 0 | 25 | 20 | 80.0% | 60.9% to 91.1% |
| kit-bare | nextjs | 17 | 0 | 8 | 0 | 0 | 25 | 17 | 68.0% | 48.4% to 82.8% |
| kit-tests | django | 19 | 4 | 2 | 0 | 0 | 25 | 23 | 92.0% | 75.0% to 97.8% |
| kit-tests | nextjs | 18 | 3 | 4 | 0 | 0 | 25 | 21 | 84.0% | 65.3% to 93.6% |

Delivered correct: the gauge passes and the judge passes. Known failure: the gauge fails and the judge fails. Silent defect: the gauge passes and the judge fails. False rejection: the gauge fails and the judge passes. The decision is right in the first two. The rate is right decisions over classified runs, with a 95% Wilson interval; a run with no gauge result is Unclassified and counts as neither right nor wrong. Descriptive: a gauge that always fails scores one minus the correct rate, so read this rate next to the correct rate.

### kit-tests against kit-bare

Outcome: the decision is right. A run counts when its gauge result agrees with the hidden judge (gauge_pass equals correct): delivered correct or known failure. Silent defects and false rejections do not count.

| Stratum | Right decision, kit-tests | Right decision, kit-bare | Difference (points) | Newcombe interval (points) |
| --- | --- | --- | --- | --- |
| stack django | 23 of 25 | 20 of 25 | +12.0 | -8.3 to +32.0 |
| stack nextjs | 21 of 25 | 17 of 25 | +16.0 | -7.8 to +37.8 |
| slot cart | 10 of 10 | 9 of 10 | +10.0 | -18.9 to +40.4 |
| slot discount | 8 of 10 | 9 of 10 | -10.0 | -42.1 to +23.6 (against the pooled direction) |
| slot ledger | 10 of 10 | 10 of 10 | 0.0 | -27.8 to +27.8 |
| slot signature | 7 of 10 | 2 of 10 | +50.0 | +6.6 to +74.0 |
| slot webhook | 9 of 10 | 7 of 10 | +20.0 | -16.0 to +51.4 |
| pooled | 44 of 50 | 37 of 50 | +14.0 | -2.3 to +29.7 (z_R = 2.05) |

Stack and slot rows use 95% intervals. A slot against the pooled direction is a flag, never a gate.

- Exact stratified test (Cochran-Mantel-Haenszel, 6 informative strata of 10): one-sided p = 0.0373, two-sided p = 0.0745.
- Interaction between stacks: none flagged.
- Secondary, no verdict: posterior P(D > 0) = 95.6%, P(D >= d*) = 1.3% (uniform prior per stack and arm).
- Cost per correct run, kit-tests over kit-bare: 2.99 (limits 1.08 to 7.13); log ratio 1.09 = structural 1.09 + retry 0.00.

**Verdict for the outcome decision-right: refuted.** Cause: the upper limit of the difference (0.2966) is below d* (0.3).

Look 1 of 1, 5 runs per cell, 100 runs. d* = +30.0 points, a = 0.025, z_R = 2.05.
Upper limit of the difference: +29.7 points. Exact one-sided p: 0.0373. Positive in every stack: yes.
Estimate at least d*: no (reported, never required).

### At the first attempt (calls held equal)

Every run is scored at its first attempt (first_correct), so both arms are compared with the same number of calls.

| Stratum | Correct, kit-tests | Correct, kit-bare | Difference (points) | Newcombe interval (points) |
| --- | --- | --- | --- | --- |
| stack django | 19 of 25 | 20 of 25 | -4.0 | -26.4 to +18.9 |
| stack nextjs | 15 of 25 | 15 of 25 | 0.0 | -25.4 to +25.4 |
| pooled | 34 of 50 | 35 of 50 | -2.0 | -19.6 to +15.8 |

All rows use 95% intervals. Secondary result: no verdict.

### Gauge against judge, per attempt

#### kit-bare

| Slot | a: gauge passes, judge correct | b: gauge passes, judge incorrect | c: gauge fails, judge correct | d: gauge fails, judge incorrect | Sensitivity | Specificity | False confidence | Runs | Attempts | Unjudged | Resamples skipped (sensitivity / specificity / false confidence) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| all | 37 | 13 | 0 | 3 | 3 of 16, 18.8% (bootstrap 0.0% to 38.5%) | 37 of 37, 100.0% (bootstrap 100.0% to 100.0%) | 13 of 50, 26.0% (bootstrap 14.0% to 38.0%) | 50 | 53 | 0 | 0 / 0 / 0 |
| cart | 9 | 1 | 0 | 3 | 3 of 4, 75.0% (bootstrap 50.0% to 100.0%) | 9 of 9, 100.0% (bootstrap 100.0% to 100.0%) | 1 of 10, 10.0% (bootstrap 0.0% to 30.0%) | 10 | 13 | 0 | 241 / 0 / 0 |
| discount | 9 | 1 | 0 | 0 | 0 of 1, 0.0% (bootstrap 0.0% to 0.0%) | 9 of 9, 100.0% (bootstrap 100.0% to 100.0%) | 1 of 10, 10.0% (bootstrap 0.0% to 30.0%) | 10 | 10 | 0 | 3430 / 0 / 0 |
| ledger | 10 | 0 | 0 | 0 | not estimable | 10 of 10, 100.0% (bootstrap 100.0% to 100.0%) | 0 of 10, 0.0% (bootstrap 0.0% to 0.0%) | 10 | 10 | 0 | 10000 / 0 / 0 |
| signature | 2 | 8 | 0 | 0 | 0 of 8, 0.0% (bootstrap 0.0% to 0.0%) | 2 of 2, 100.0% (bootstrap 100.0% to 100.0%) | 8 of 10, 80.0% (bootstrap 50.0% to 100.0%) | 10 | 10 | 0 | 0 / 1086 / 0 |
| webhook | 7 | 3 | 0 | 0 | 0 of 3, 0.0% (bootstrap 0.0% to 0.0%) | 7 of 7, 100.0% (bootstrap 100.0% to 100.0%) | 3 of 10, 30.0% (bootstrap 0.0% to 60.0%) | 10 | 10 | 0 | 255 / 0 / 0 |

#### kit-tests

| Slot | a: gauge passes, judge correct | b: gauge passes, judge incorrect | c: gauge fails, judge correct | d: gauge fails, judge incorrect | Sensitivity | Specificity | False confidence | Runs | Attempts | Unjudged | Resamples skipped (sensitivity / specificity / false confidence) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| all | 37 | 6 | 0 | 52 | 52 of 58, 89.7% (bootstrap 76.7% to 96.9%) | 37 of 37, 100.0% (bootstrap 100.0% to 100.0%) | 6 of 43, 14.0% (bootstrap 4.5% to 25.0%) | 50 | 95 | 0 | 0 / 0 / 0 |
| cart | 10 | 0 | 0 | 6 | 6 of 6, 100.0% (bootstrap 100.0% to 100.0%) | 10 of 10, 100.0% (bootstrap 100.0% to 100.0%) | 0 of 10, 0.0% (bootstrap 0.0% to 0.0%) | 10 | 16 | 0 | 295 / 0 / 0 |
| discount | 8 | 2 | 0 | 2 | 2 of 4, 50.0% (bootstrap 0.0% to 66.7%) | 8 of 8, 100.0% (bootstrap 100.0% to 100.0%) | 2 of 10, 20.0% (bootstrap 0.0% to 50.0%) | 10 | 12 | 0 | 1021 / 0 / 0 |
| ledger | 10 | 0 | 0 | 0 | not estimable | 10 of 10, 100.0% (bootstrap 100.0% to 100.0%) | 0 of 10, 0.0% (bootstrap 0.0% to 0.0%) | 10 | 10 | 0 | 10000 / 0 / 0 |
| signature | 0 | 3 | 0 | 44 | 44 of 47, 93.6% (bootstrap 82.4% to 100.0%) | not estimable | 3 of 3, 100.0% (bootstrap 100.0% to 100.0%) | 10 | 47 | 0 | 0 / 10000 / 250 |
| webhook | 9 | 1 | 0 | 0 | 0 of 1, 0.0% (bootstrap 0.0% to 0.0%) | 9 of 9, 100.0% (bootstrap 100.0% to 100.0%) | 1 of 10, 10.0% (bootstrap 0.0% to 30.0%) | 10 | 10 | 0 | 3535 / 0 / 0 |

Positive means the judge fails. Sensitivity is d / (b + d), specificity a / (a + c), false confidence b / (a + b). Limits are 95% percentile bootstrap limits that resample whole runs (10,000 resamples, seed 20261118); a resample whose denominator is empty is skipped and counted. A rate of 0% or 100% gets limits of zero width from the bootstrap: that says the sample showed no variation, not that the rate is known. Attempts with no judge result are left out and counted as unjudged. Tables are never pooled across arms. Secondary result: no verdict.

