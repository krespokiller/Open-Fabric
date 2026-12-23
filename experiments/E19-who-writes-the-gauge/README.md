# E19: Who writes the gauge

**Exploratory, in progress.** An independent gauge is of little use if a person has to write one for each project: the three of [E18](../E18-cost-and-serious-defects/README.md) have 860 to 990 lines each and took an agent 137,000 to 168,000 tokens. This experiment asks whether the agent that the user already has can write the gauge from the brief, and whether it does it better when it writes only the business rules and a program makes the checks.

| Field | Value |
| --- | --- |
| Status | `designed` (stage 1 exploratory, running) |
| Kind | exploratory. A confirmatory stage with a frozen kit and a brief that the kit has never seen follows, if stage 1 is worth it |
| Dates | Designed and started on 2026-12-23, before E18 ended and without looking at its results |
| Theses | T31, proposed |
| Scope | Claude Code with Haiku as author; three briefs (`booking`, `giftcards`, `dispatch`); services in memory with planted defects |
| Tag and hash | None |
| Data | [`data/`](data/) |

## 1. Verdict per thesis

None. An exploratory run gives no verdict.

## 2. Design

### Who decided what

The owner asked on 2026-12-23 to go on, to iterate many times and to invent "a real OpenFabric". The question, the kit, the arms and the measures were chosen by the assistant. The owner has not confirmed them.

### The idea

The author writes a **contract**: the rules of the business, once, as a small program in memory with plain data and one call at a time ([guide](../../bench/gauge-lab/kit/GUIDE.md)). The kit makes the checks from it, with no language model:

| Step | How | Where the idea comes from |
| --- | --- | --- |
| Which series of calls to send | It invents thousands on the rules alone, and keeps those that tell the contract from slightly wrong copies of it (`<` in place of `<=`, a rule left out) | Tests chosen by mutation ([Fraser and Zeller, ISSTA 2010](https://www.st.cs.uni-saarland.de/publications/details/fraser-issta-2010)); swarm testing ([Groce and others, ISSTA 2012](https://www.cefns.nau.edu/~adg326/issta12.pdf)) |
| Is the answer right | It compares the service with the rules after each call | Model-based testing (QuickCheck; Claessen and Hughes, 2000); Amazon checks S3 storage nodes against small executable models, and reports 16 problems stopped before production ([Bornholt and others, SOSP 2021](https://www.cs.utexas.edu/~bornholt/papers/shardstore-sosp21.pdf)) |
| Calls at the same moment | It finds the calls that are fine alone and not together, sends them at once, and accepts any result that some order of them explains | Linearizability ([Herlihy and Wing, 1990](https://www.cs.columbia.edu/~wing/publications/HerlihyWing90.pdf)) |
| Repeated calls, wrong keys, bad data, forged events, provider failures, long lists | Made from the shape of each call | Fuzzing of interfaces (Schemathesis, RESTler) |
| What the brief does not say | The author marks it. The kit also lists what the contract takes for granted, as questions | Promise 2 of OpenFabric |

The references with a link were found by search on 2026-12-23; their papers were not read again in full. QuickCheck and the tools of the fourth row are cited from memory. The closest recent work that the search found is RESTestBench (arXiv 2604.25862), a benchmark of REST tests that models write from requirements in plain language. It could not be opened from this environment, so nothing is claimed about how this kit differs from it.

### The arms

| Arm | What the agent writes | What it has |
| --- | --- | --- |
| `free` | The HTTP checks, by hand | The brief, the [guide of the checks](../../bench/gauge-lab/author/free-guide.md) with a helper library, and a command that loads the file |
| `contract` | The rules | The brief, the guide of the contract, and a command that tries the contract without a service |

Same agent, same brief, same sandbox as the bench. No service exists yet, so neither arm can run its checks. Both guides say what a sound gauge must not ask for, with the same words.

### What is measured

The [testbed](../../bench/gauge-lab/planted/README.md) has two sets of small services for each brief. Set A was made by the authors of our gauges, and set B by the authors of the hidden judges.

| Measure | Meaning |
| --- | --- |
| Wrong checks | Checks that fail the reference, which is sound |
| Sound services passed | Of the reference and its sound variants. A gauge that fails one of them sends the agent to break good code |
| Defects caught | Of the services with one planted defect. A check that fails the reference does not count |
| Cost | Dollars, tokens and lines |

### Biases, declared

- The kit was written with set A in view, and with the three gauges of E18. Results on set A say how far the kit was tuned, not how good it is. The assistant has never seen set B, neither its code nor the names of its defects.
- The planted defects are the ones that the authors of our gauges thought of. Real defects can be others.
- The guide was changed between tries, after seeing what failed. Each try is reported with its version.
- The sound variants include choices that some would call defects.

## 3. Controls

**Contracts written by the assistant**, who knew the kit and set A: the ceiling of the machine with right rules.

| Brief | Lines | Sound passed | Defects of set A caught | The gauge written by hand for E18 |
| --- | --- | --- | --- | --- |
| booking | 112 | 16/17 | 67/74 | 74/76, 976 lines |
| giftcards | 103 | 11/11 | 78/80 | 80/80, 993 lines |
| dispatch | 104 | 19/19 | 75/82 | 81/82, 863 lines |

The figures come from different versions of the kit of the same night. They are measured again when the kit is frozen.

## 4. Results so far

Set A. One author per cell, so nothing here is more than a first look.

| Try | Brief | Arm | Lines | Dollars | Wrong checks | Sound passed | Caught |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | dispatch | free | 624 | 0.040 | 1 | not counted | not counted |
| 1 | dispatch | contract | 200 | 0.023 | 0 | 15/19 | 74/82 |
| 2 | booking | free | 880 | 0.047 | 1 | 0/17 | 49/74 |
| 2 | booking | contract | 195 | 0.036 | 0 | 16/17 | 58/74 |
| 2 | giftcards | free | 624 | 0.034 | 1 | 0/11 | 54/80 |
| 2 | giftcards | contract | 169 | 0.022 | 0 | 11/11 | 73/80 |
| 2 | dispatch | free | 712 | 0.033 | 0 | 17/19 | 55/82 |
| 2 | dispatch | contract, first kit | 212 | 0.029 | 74 | 0/19 | 30/82 |
| 2 | dispatch | contract, same file with the kit corrected | 212 | 0.029 | 0 | 17/19 | 66/82 |

- **Three of the four gauges written by hand had a check that fails the reference.** In try 1 the check of dispatch said that a take and a cancellation at the same moment cannot both work. They can: first one, then the other. The kit cannot make that mistake, because it accepts any order that the rules explain.
- The four sound services that the first contract refused were built on points that the brief leaves open, and the agent had taken them for granted. The command that reads the contract now lists such points as questions.
- **The second contract of dispatch failed the reference in 74 checks, and the kit was to blame.** The author had to mark by hand which reads mix the data of everybody, and forgot one. The kit now finds it alone: it tells the same story next to another one and looks at which answers change. The kit also planned times at one moment and sent them later, so "now" had become the past. The same file, with no change, went from 0 to 17 of 19 sound services.

### Corrections

- 2026-12-23. The first score of the giftcards gauge written by hand said 10 of 11 sound services. The scorer had a bug: it left out a check that fails the reference while other sound services were still being scored. The right figure is 0 of 11. The bug favoured `free`; no other cell changed.

## 5. Deviations

None yet.

## 6. Limits

- One model writes, one stack is not even involved: the services of the testbed live in memory and answer in a millisecond.
- A contract that misreads the brief asks the service for the wrong thing. Nothing here measures what a building agent does then. That is the next experiment.

## 7. What changes

Nothing yet.
