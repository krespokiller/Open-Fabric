# Description of the runs

## Per pair of stack and slot

| Stack | Slot | kit-bare correct | kit-bare gauge passed | kit-bare decision right | kit-tests correct | kit-tests gauge passed | kit-tests decision right |
| --- | --- | --- | --- | --- | --- | --- | --- |
| django | cart | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 |
| django | discount | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 |
| django | ledger | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 |
| django | signature | 2 of 5 | 5 of 5 | 2 of 5 | 0 of 5 | 1 of 5 | 4 of 5 |
| django | webhook | 3 of 5 | 5 of 5 | 3 of 5 | 4 of 5 | 5 of 5 | 4 of 5 |
| nextjs | cart | 4 of 5 | 5 of 5 | 4 of 5 | 5 of 5 | 5 of 5 | 5 of 5 |
| nextjs | discount | 4 of 5 | 5 of 5 | 4 of 5 | 3 of 5 | 5 of 5 | 3 of 5 |
| nextjs | ledger | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 | 5 of 5 |
| nextjs | signature | 0 of 5 | 5 of 5 | 0 of 5 | 0 of 5 | 2 of 5 | 3 of 5 |
| nextjs | webhook | 4 of 5 | 5 of 5 | 4 of 5 | 5 of 5 | 5 of 5 | 5 of 5 |

Each entry is a count of runs out of the runs in that pair. The decision is right when the gauge result equals the judge result.

## Agreement inside a cell

| Arm | Cells | Cells with 2 or more runs | Same correct result | Same gauge result |
| --- | --- | --- | --- | --- |
| kit-bare | 10 | 10 | 5 | 10 |
| kit-tests | 10 | 10 | 8 | 8 |

Mixed cells of kit-bare:

- django / signature: 2 of 5 correct
- django / webhook: 3 of 5 correct
- nextjs / cart: 4 of 5 correct
- nextjs / discount: 4 of 5 correct
- nextjs / webhook: 4 of 5 correct

Mixed cells of kit-tests:

- django / webhook: 4 of 5 correct
- nextjs / discount: 3 of 5 correct

A cell is one arm in one stack and slot. A mixed cell has runs that disagree on correct or wrong, so the same recipe gave different results.

## Detection per run

| Arm | Wrong runs | Never built | Built and rejected | Silent defects | Detection rate | 95% Wilson |
| --- | --- | --- | --- | --- | --- | --- |
| kit-bare | 13 | 0 | 0 | 13 | 0 of 13 (0.0%) | 0.0% to 22.8% |
| kit-tests | 13 | 0 | 7 | 6 | 7 of 13 (53.8%) | 29.1% to 76.8% |

A wrong run is one that fails the hidden judge. It is detected when the run ended without the gauge passing, and it is a silent defect when the gauge passed anyway. The rate is detected runs over wrong runs.

## The loop

| Arm | Runs | Attempts | Runs with more than one attempt | Gauge result changed | Judge result changed | Tokens of first attempts | Tokens of all attempts | Share after the first attempt |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| kit-bare | 50 | 53 | 3 | 3 | 2 | 216,969 | 235,036 | 7.7% |
| kit-tests | 50 | 95 | 12 | 5 | 3 | 236,592 | 701,939 | 66.3% |

Changed means the first and the last attempt of a run gave different results. Tokens are prompt plus completion. The share is the part of all tokens spent after the first attempt.
