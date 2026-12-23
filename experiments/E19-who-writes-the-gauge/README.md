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
| `pair`, `panel` | Added in try 3 and after it: see the results | |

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

Set A. One or two authors per cell, so nothing here is more than a first look.

### Tries 1 and 2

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

### Try 3: the new guide, two authors per cell, and pairs

The guide now says which points a brief often leaves open and which go without saying. Arm `pair`: a third agent gets two contracts of the same brief, runs `contract compare`, which sends the checks of each one to the other as if it were the service, and settles the differences from the brief.

| Brief | Arm | Lines | Dollars | Wrong checks | Sound passed | Caught |
| --- | --- | --- | --- | --- | --- | --- |
| booking | free 1 | 904 | 0.059 | 0 | 14/17 | 50/74 |
| booking | free 2 | 774 | 0.050 | 1 | 0/17 | 46/74 |
| booking | contract 1 | 223 | 0.042 | 0 | 17/17 | 63/74 |
| booking | contract 2 | 222 | 0.032 | 0 | 17/17 | 62/74 |
| giftcards | free 1 | 752 | 0.039 | 0 | 8/11 | 58/80 |
| giftcards | free 2 | 869 | 0.050 | 1 | 0/11 | 57/80 |
| giftcards | contract 1 | 178 | 0.015 | 8 | 0/11 | 75/80 |
| giftcards | contract 2 | 177 | 0.022 | 0 | 10/11 | 74/80 |
| giftcards | pair 1 | 182 | 0.015, plus 0.037 of the two contracts | 0 | 11/11 | 74/80 |
| dispatch | free 1 | 671 | 0.041 | 0 | 16/19 | 57/82 |
| dispatch | free 2 | 732 | 0.035 | 1 | 0/19 | 51/82 |
| dispatch | contract 1 | 210 | 0.022 | 0 | 17/19 | 75/82 |
| dispatch | contract 2 | 215 | 0.032 | 33 | 0/19 | 67/82 |
| dispatch | pair 1 | 222 | 0.026, plus 0.054 of the two contracts | 19 | 0/19 | 71/82 |

The pair of booking was made (228 lines, 0.031 dollars) and is not scored yet.

- **A contract caught more than every gauge written by hand of the same brief**, in the six cases, with about a quarter of the lines.
- **A contract still can reject every sound service**: two of six did. In giftcards 1 the kit was to blame: the author listed 50,001 as a number to try next to the limit of 50,000, and the kit sent it as a good amount. In dispatch 2 the author was: the brief says that `GET /deliveries/{id}` is for "courier, admin", and the contract refused the couriers who do not hold the delivery.
- **The pair did not correct that mistake. It made it worse than one of its two sources**: contract 1 had marked the case as open, and the third agent took the side of contract 2. Two agents of the same model share their prejudices, so their agreement proves little.
- **Most defects that a contract misses sit where the contract says "the brief does not say"**, because the kit then checked nothing.

### What changed in the kit after try 3

| Change | Why |
| --- | --- |
| A question can have an answer inside the contract: `answers: { 'POST /things: the words': 'refuse' }`. The client can give it, or a **panel**: five agents that read the brief and the cases, each one alone. A doubt is settled when the five agree. A refusal stays when four of five want it | What the brief leaves out is decided by somebody, and written down, not lost. The four of five was chosen after seeing votes on the three briefs |
| An open case is sent anyway: any answer is fine, but the service must not break, and a call that it refuses changes nothing | Open is not the same as unchecked |
| The kit tries strange values (a time that has passed, the email of somebody else, an empty text) when the contract says what happens then | A rule that is never reached is not checked |
| What ends while the payment provider is down must not be charged when it comes back. Another order that stays alive shows when the service has asked again | A defect of set A that no gauge of try 3 saw |
| Numbers outside the limits of a field are no longer sent as good ones. The check of forged events no longer ends early. A repeated call that "changes nothing" can answer anything in a race too | Three faults of the kit |

### The held-out exam, written before it runs

Everything above was tuned with set A in view. Two new exams measure it: [`stock`](../../bench/gauge-lab/heldout/stock/brief.md), warehouses, and [`rental`](../../bench/gauge-lab/heldout/rental/brief.md), tools for rent with payments. For each one an agent that knew nothing of the kit wrote the brief, a service with one flag per defect (80 and 79), 18 sound variants, and tests that prove the exam. The assistant asked for counts only and has not opened the services or their tests; the scorer never prints names for them. Those authors read one service of set A for the format.

- **Arms:** `free`, `contract` and `panel` (the same contract, with the answers of the panel). Three authors per brief and arm, Haiku. No file is repaired or left out: a file that does not load counts as 0 sound and 0 caught.
- **The guide and the prompts are frozen** when the authors start. **The kit is frozen** before the first score of a held-out exam, once set A shows no new false alarm. A later version of the kit is reported apart, and no longer as unseen.
- **The assistant expects:** a contract catches more than `free` in both briefs; the panel passes at least as many sound services as the contract alone; and some contract still rejects every sound service because it misreads a sentence.
- **It would count against the idea** if `free` caught as many defects, or if most of the contracts with a panel rejected the reference.

This is still exploratory: 6 authors per arm give no verdict.

### The held-out exam, first score (2026-12-23)

Frozen kit (`fb0deb6`), 18 gauges, 1.04 dollars in authors. "Wrong" are the checks that fail the reference. Sound counts the reference and 18 variants.

| Brief | Arm | Wrong checks (author 1, 2, 3) | Sound passed, of 19 | Defects caught |
| --- | --- | --- | --- | --- |
| stock | `free` | 1, 1, 1 of 42 to 47 | 0, 0, 0 | 61, 65, 63 of 80 |
| stock | `contract` | 148, 139, 119 of 146 to 165 | 0, 0, 0 | 5, 28, 25 of 80 |
| stock | `panel` | 151, 130, 124 of 150 to 158 | 0, 0, 0 | 5, 30, 29 of 80 |
| rental | `free` | 1, 0, 1 of 37 to 55 | 0, 17, 0 | 50, 53, 53 of 79 |
| rental | `contract` | 2, 77, 4 of 102 to 122 | 0, 0, 0 | 61, 26, 63 of 79 |
| rental | `panel` | 2, 78, 7 of 103 to 121 | 0, 0, 0 | 60, 25, 63 of 79 |

**The idea failed this exam.** No gauge made from a contract passed one sound service, with a panel or without it. In `stock` the gauges written by hand also caught more. Both are things that the plan above counts against the idea. A gauge written by hand is not good enough either: 5 of 6 reject the reference.

### Why it failed, and what came out of it

The causes were found without opening the exams: a contract was served as a service and tested with its own checks, and the contracts of the three authors were compared with each other.

| Cause | Whose | Cases |
| --- | --- | --- |
| The kit did not learn the keys of people whom the author registered by hand | Kit | stock 1 |
| In a list of everybody's data, the kit told old rows from new ones by `id`. The rows of the stock have `product_id` | Kit | stock 1, 2 and 3 |
| The author decided in silence what the brief does not say: a report whose last day comes before its first one is empty | Author | rental 2 |

**Several authors at once.** The third cause led to a new part of the kit, [`agree.mjs`](../../bench/gauge-lab/kit/agree.mjs). Several contracts of the same brief, written apart, run side by side. Each step is given to all of them, and only what all answer is asked of the service. Where they differ, the case is open and becomes a question for the client. No agent decides who is right, which is what failed with the arm `pair`.

| Three authors together, no panel | Wrong checks | Sound passed | Caught | Best single contract before |
| --- | --- | --- | --- | --- |
| booking, set A | 0 | 17/17 | 64/74 | 17/17, 67/74 |
| giftcards, set A | 0 | 11/11 | 76/80 | 11/11, 77/80 |
| dispatch, set A | 0 | 17/19 | 75/82 | 17/19, 75/82 |
| stock, held-out | 1 of 128 | 4/19 | 69/80 | 0/19, 28/80 |
| rental, held-out | 2 of 116 | 0/19 | 58/79 | 0/19, 63/79 |

In `dispatch`, one of the three contracts holds the mistake that rejected every sound service in try 3. Together they do not. The last two rows are not a clean exam: the kit was corrected after the first score.

**After that score the assistant opened a part of the two exams:** the answers of the reference to its own wrong checks. The defects and their names stay closed. The contracts were right in all three cases. The kit asked for too much: 149,999 units of a tool, a refusal of a call signed a day ago (now it is a note, not a failure), and a receipt of 0 cases that one author had left open. With those corrected, the reference passes the 109 checks of rental and the 131 of stock. `stock` and `rental` no longer count as unseen. Two new exams, `invoices` and `classes`, are being written by agents that do not know the kit.

### The second held-out exam, written before it runs

Two new briefs, `invoices` (no payment provider) and `classes` (with one), each by an agent that knows nothing of the kit. The assistant sees counts only, and reads only the brief, after the scores. Proposed by the assistant.

- **Arms.** `free`, three gauges per brief written by hand. `contract`, six contracts per brief, each one alone. `three`, the same six contracts as two groups in the order in which they were made: 1, 2, 3 and 4, 5, 6. The first of each group leads. All the authors are Haiku. No panel: it did not help in the first exam.
- **Nothing is repaired or left out.** A gauge that does not load counts as 0 and 0. In a group, a contract that does not load is left out by the kit, as it would be for a user, and it is said.
- **Frozen before the authors start:** the guide, the prompts and the kit, in commit `cd1a42e`. If the kit is corrected after the first score, the new figures are reported apart.
- **What is counted:** checks that fail the reference, sound services passed, defects caught, dollars.
- **It would support the idea** if at least 3 of the 4 groups have no wrong check and pass at least 80% of the sound services, and catch on average at least as many defects as `free`.
- **It would count against it** if 2 or more groups reject the reference, or if they catch fewer defects than `free`.
- **The assistant expects** 3 of 4 groups with no wrong check, 65 to 85% of the defects caught, and at least half of the single contracts and of the gauges written by hand rejecting the reference.

Still exploratory: 4 groups give no verdict. A confirmatory stage needs more briefs.

**2026-12-23, before any score: the authors were stopped and start again.** Four contracts were finished or on their way when the check of one of them, for `invoices`, had been running for 17 minutes. To test itself, the kit makes slightly wrong copies of the contract. In one of them a walk from day to day never ended, and nothing stopped it. A user would have met the same. The kit now stops a rule that turns 100,000 times. The same commit also tries a time some seconds after a good one, which came from E20. No gauge of this exam had been scored. The stopped contracts are kept and not used, and all the authors start from zero with the new kit, frozen in commit `8f7c274`. To find the cause, the assistant read parts of that contract, so it knows some rules of `invoices` before the scores, and none of the exam.

### The second held-out exam, first score (2026-12-23)

**The groups failed, by the criteria written before.** 3 of the 4 groups have wrong checks and reject the reference, and the fourth catches 12 of 80 defects.

| Brief | Gauge | Checks | Wrong checks | Sound services passed | Defects caught |
| --- | --- | --- | --- | --- | --- |
| `invoices` | three authors, 1 2 3 | 28 | 0 | 17 of 19 | 12 of 80 |
| `invoices` | three authors, 4 5 6 | 29 | 1 | 0 of 19 | 11 of 80 |
| `invoices` | by hand, 1, 2 and 3 | 27, 40, does not load | 0, 0, - | 15, 15, 0 of 19 | 68, 66, 0 of 80 |
| `invoices` | one author, 1 to 6 | 89 to 106 | 57 to 69 | 0 of 19, all six | 35 to 53 of 80 |
| `classes` | three authors, 1 2 3 | 108 | 28 | 0 of 19 | 80 of 80 |
| `classes` | three authors, 4 5 6 | 106 | 37 | 0 of 19 | 44 of 80 |
| `classes` | by hand, 1, 2 and 3 | 44, 63, 45 | 0, 3, 1 | 13, 0, 0 of 19 | 55, 51, 51 of 80 |
| `classes` | one author, 1 to 6 | 103 to 112 | 29 to 40 | 0 of 19, all six | 48 to 80 of 80 |

A gauge that rejects the reference is of no use, whatever it catches: the 80 of 80 of `classes` is not a merit.

**The gauges by hand did better here.** In 3 of 6 they had no wrong check, and those 3 caught 55 to 68 of 80. In the first exam they had none.

### Why the second exam failed

The assistant compared the answers of the reference with the wrong checks, and read both briefs, after the scores of the groups. It has not seen the defects. No wrong check came from an author who read the brief badly. All of them came from the kit:

1. **It had no way to write a list of rows**, such as the lines of an invoice. Each author found their own, the kit did not accept that of the others, and so three authors agreed on almost nothing: that is the 28 checks.
2. **It took for granted that everything a service shows can be taken apart.** The kit cannot empty the service between checks, so it takes away what was there before. That works for a sum. It does not for a number that goes on from one invoice to the next, nor for a percentage.
3. **A limit to the second.** A class that starts in exactly 12 hours is on time when the check is made and late when the service gets it.

With the kit corrected, the same contracts give no wrong check on either brief. Scored again, and apart, because `invoices` is no longer unseen: 74 and 73 of 80 defects, 17 of 19 sound services, against 12 and 11 before.

### The third held-out exam, written before it runs

**2026-12-23.** The second exam went against the idea for its groups (section 4). Its two causes were errors of the kit, not of the authors, and the kit has changed because of them: `invoices` and `classes` are no longer unseen. So two more briefs, `timesheets` (no payment provider) and `takeaway` (with one), each written, with its 80 defects and 18 sound variants, by an agent that knows nothing of the kit. Proposed by the assistant.

- **The same design and the same criteria as the second exam:** three gauges by hand (`free`), six contracts alone (`contract`), the same six as two groups of three (`three`), all by Haiku; nothing is repaired or left out. **Supports** the idea if at least 3 of the 4 groups have no wrong check and pass at least 80% of the sound services, and catch on average at least as many defects as `free`. **Counts against it** if 2 or more groups reject the reference, or if they catch fewer defects than `free`.
- **Frozen before the authors start:** the guide, the prompts and the kit, in commit `e670c01`.
- **What changed in the kit since the second exam.** Lists of rows and numbers with decimals. A number that counts for everybody, such as the number of an invoice, may start anywhere. Fields that cannot be taken apart, such as a percentage, are compared with everything the checks have made. A limit to the second is not judged when nobody can tell on which side the call fell. The rules on the minute that are past by the time a check runs move forward. And one change that is not about any brief: before a check counts, the contract itself, served by the kit, has to pass it. If it does not, the error is of the kit and the check is left out.
- **Also counted now:** the checks that say nothing, because the kit steps back when the case is open. In `classes` they were 30 of 105 before the last change and 1 of 105 after it. A check that says nothing looks like one that passes, so the count is part of every score from here on.
- **The assistant expects** 3 of 4 groups with no wrong check, and 70 to 90% of the defects caught. The likeliest cause of failure is again something that the kit cannot express. If that happens, two exams in a row say that each new kind of business needs work on the kit, and that is a finding about the cost of the idea.

**Written on 2026-12-23 at 13:15 UTC, after the authors ended and before any score of this exam.** `contract check` started for the 12 authors of contracts, and the assistant read the last message of each one. The six authors of `takeaway` say that the kit has no list of plain texts (`options`). Five of them also say that it has no field that may be left out (`code`, and `address` when the order is collected), and the sixth, number 5, warns of the consequence: a correct service that takes a missing field would fail the check. Number 6 warns of the same. All twelve say that the check never reaches a limit that needs many calls of the same kind (50 hours in a week, 5 places in a slot, 3 orders in a day). So the assistant now expects the two groups of `takeaway` to have wrong checks, which would be the "counts against" of the plan. The kit stays frozen until the scores are out. These messages also describe parts of both briefs, so the assistant is no longer blind to those parts.

| Cost of an author, average | `contract` (6) | `free` (3) |
| --- | --- | --- |
| `timesheets` | US$0.143 | US$0.064 |
| `takeaway` | US$0.093 | US$0.082 |

### The third held-out exam, first score (2026-12-23)

**It counts against the idea, by the criteria written before.** 2 of the 4 groups have a wrong check and reject the reference, and the groups catch 26 of 80 defects on average, against 57 for the gauges by hand. The assistant had expected 3 of 4 groups with no wrong check and 70 to 90% caught.

| Brief | Gauge | Checks | Wrong checks | Sound services passed | Defects caught |
| --- | --- | --- | --- | --- | --- |
| `timesheets` | three authors, 1 2 3 | 116 | 0 | 16 of 19 | 41 of 80 |
| `timesheets` | three authors, 4 5 6 | 120 | 0 | 18 of 19 | 46 of 80 |
| `timesheets` | by hand, 1, 2 and 3 | 40, 48, 46 | 0, 0, 1 | 17, 19, 0 of 19 | 56, 57, 55 of 80 |
| `takeaway` | three authors, 1 2 3 | 50 | 1 | 0 of 19 | 9 of 80 |
| `takeaway` | three authors, 4 5 6 | 47 | 1 | 0 of 19 | 7 of 80 |
| `takeaway` | by hand, 1, 2 and 3 | 65, 69, 56 | 5, 2, 0 | 0, 0, 16 of 19 | 51, 64, 59 of 80 |

Of the 12 contracts alone, four of `timesheets` have a score: 1, 0, 2 and 7 wrong checks, 0, 18, 0 and 0 sound services passed, and 40, 44, 53 and 48 defects caught. The other eight are on hold since 2026-12-23, to leave the machine to [E22](../E22-gauge-or-list/README.md). They do not change the verdict, which is about the groups.

**Two exams in a row say the same: on a kind of business that the kit has not met, the checks made from the rules are worse than the checks that the same model writes by hand.** The kit then gets better at that business, and that work is part of the cost of the idea.

**Why, looked at after the scores of the groups:**

1. **`takeaway`.** The wrong check asks the service to refuse a dish without `options`, and the kit had no way to say that a field may be left out. Worse, it had no list of plain texts, so each author wrote the options of an order in another way. The three never agreed on `POST /orders`, so the checks never made one order. That is the 9 and the 7. The authors had said both things in their last message.
2. **`timesheets`.** No wrong check, but few defects caught. The plan did not reach rules that need many calls, such as 50 hours in one week, and all six authors had said that too.

### Checks by hand and rules together (2026-12-23, exploratory)

The third exam says that neither way is enough alone: the checks by hand catch more on a new business, and some of them are wrong. So the two were joined. Each contract is served as if it were the finished service and takes the checks by hand. A check that two of the three contracts contradict is dropped. A check that meets a case where the contract says that the brief is silent contradicts nobody. What is left is added to the checks of the kit (`kit/sift.mjs`).

**This rule was chosen after seeing these exams, so these numbers do not confirm it.** The assistant proposed it. The first version counted a silence as a contradiction and threw away most of the good checks of `invoices` (12 to 28 kept of 27 to 43); that is why a silence is apart.

| Brief | Contracts alone, caught | By hand alone, caught | Together, caught | Together, sound services passed |
| --- | --- | --- | --- | --- |
| `invoices` | 68 and 70 | 66 to 68 | 73 to 76 | 14 to 17 of 19 |
| `classes` | 53 and 54 | 55 | 68 to 71 | 13 to 14 of 19 |
| `timesheets` | 41 and 46 | 56 and 57 | 62 to 65 | 16 to 18 of 19 |
| `takeaway` | 7 and 9 | 59 | 10 to 18 | 0 of 19 |

- All out of 80 defects. Each number joins one group of three contracts with one author of checks. "By hand alone" counts only the authors with no wrong check. The third author of checks of `classes` is missing: the run did not end in its time.
- **No wrong check is left.** The 11 authors measured wrote 11 wrong checks, and the contracts removed all of them.
- **More sound services are rejected.** The checks by hand reject services that do in another way what the brief leaves open, and the contracts do not remove those: `classes` passes 19 of 19 with the contracts alone.
- **`takeaway` shows the risk.** Its contracts had no way to write the options of an order, so they contradicted good checks too, and most were lost. Contracts written with the corrected guide do not have this problem: see below.

### The corrected kit on businesses it already knows (2026-12-23)

None of these numbers is a test on an unseen business. They say if a correction works and breaks nothing.

| Version | Brief | Authors | Wrong checks | Sound services passed | Defects caught |
| --- | --- | --- | --- | --- | --- |
| v13 | `classes` | 1 2 3, and 4 5 6 | 0 and 0 | 19 and 19 of 19 | 54 and 53 of 80 |
| v13 | `invoices` | 1 2 3, and 4 5 6 | 0 and 0 | 17 and 17 of 19 | 70 and 68 of 80 |
| v13 | `rental` | 1 2 3 | 0 | 18 of 19 | 59 of 79 |
| v11 | `stock` | three | 0 | 17 of 19 | 63 of 80 |
| v11 | `booking`, `dispatch`, `giftcards` | three | 0 | 17 of 17, 17 of 19, 11 of 11 | 62 of 74, 73 of 82, 76 of 80 |

The score of v13 on `rental` 4 5 6 and on `stock` was stopped to leave the machine to the third exam.

**After the third exam, six new contracts for `takeaway` were written with the corrected guide**, at US$0.05 each against 0.09 before. They brought out errors of the kit, and each one was corrected with a test that fails without the correction:

1. A list that shows everybody's data only to the staff, such as the orders in the kitchen, was compared with an answer that the back office may not even ask for. More than half of the checks failed on the contract itself and were left out.
2. A name that a contract writes in capitals was not renewed for each check, so some checks asked for a code that did not exist and proved nothing.
3. A plan made some time ago asked for bookings that were too late by then. This is why the detection scores of `takeaway` taken on that day are not given: the longer the score ran, the more sound services failed.
4. A list that may be empty and does not come may be taken as empty, and the kit demanded that it was refused.

With all of that, no check of the two groups of `takeaway` (137 and 124 checks) or of `timesheets` (114 and 123) is wrong on the reference. The filter of the checks by hand drops the 8 wrong ones and none of the 316 good ones, with either group. How many defects this kit catches is still to be measured.

### Corrections

- 2026-12-23. The first score of the giftcards gauge written by hand said 10 of 11 sound services. The scorer had a bug: it left out a check that fails the reference while other sound services were still being scored. The right figure is 0 of 11. The bug favoured `free`; no other cell changed.

## 5. Deviations

**2026-12-23, found after the group scores of the second held-out exam: its authors did not get the whole kit.** The script that prepares the folder of an author copied the files of the kit from a list written by hand, and the list lacked `agree.mjs`, added at 05:45 that day. So `contract check` did not start for any of the 12 authors of `contract` in that exam, nor for the 12 of [E21](../E21-building-an-unseen-business/README.md), nor for the 3 that were stopped. The earlier stages of this experiment and E20 are not affected.

- Of the 24, 20 wrote a stand-in for the missing file and ran the tool; 4 never ran it (`classes` 3, `invoices` 4 and 5, `rental` 1). So the contracts were written in worse conditions than planned, and their cost includes the detour.
- It does not explain the failure of the groups: both causes were measured in the kit, and the same contracts, untouched, give no wrong check with the kit corrected.
- The authors said it in their last message, and the assistant had not read those messages. From now on the script runs the tool once before each author starts, and a test runs it in a folder with nothing else.

## 6. Limits

- One model writes, one stack is not even involved: the services of the testbed live in memory and answer in a millisecond.
- A contract that misreads the brief asks the service for the wrong thing. Nothing here measures what a building agent does then. That is the next experiment.

## 7. What changes

Nothing yet.
