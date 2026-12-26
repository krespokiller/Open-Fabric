# E33: The chassis against one sentence

**The rule cannot decide, and the chassis fails its limit of cost.** 24 of 36 services on the chassis are whole and 17 of 36 with the sentence: 19 points, which luck could still give (p = 0.07). It costs 2.4 times the sentence, and 1.5 was the most allowed. **Read one by one, the failures say more than the count:** the agents make few mistakes of their own on the chassis, 5 against 33 with the sentence, and the guide of the library adds 14 of its own, 12 of them from one line. And the mistake with dates that started all this did not appear in any of the 84 services, not even without the sentence.

In [E30](../E30-chassis/README.md) every service built on the sealed chassis was whole and half of those from scratch were. All of that gain is one kind of mistake, dates that do not exist, and [E32](../E32-rough-treatment/README.md) looked for a second one and did not find it. One sentence in the request may do the same for nothing. This experiment decides if the chassis keeps its place for services of this size: six businesses that nobody has used, the chassis repaired, harder exams, and the sentence as its rival.

| Field | Value |
| --- | --- |
| Status | `reported`. Proposed by the assistant on 2026-12-26 |
| Kind | exploratory: the owner has not confirmed the thesis or the rule. The rule was written before any build and is applied as it is |
| Dates | 2026-12-26 |
| Theses | T34, in [`docs/theses.md`](../../docs/theses.md) |
| Research questions | RQ2 Assembly |
| Scope | Claude Code with Haiku, Next.js, complete briefs, six businesses |
| Tag and hash | No tag. Harness hash `0bf1e947f6297ae5`… |
| Data | The 84 services: [`data/services.csv`](data/services.csv). The simulation of the size: [`data/power.py`](data/power.py). The score: [`data/score.py`](data/score.py). The cost: [`data/cost.py`](data/cost.py) |

## 1. Verdict per thesis

| Thesis | Claim | Primary comparison and criterion | Verdict | Reason |
| --- | --- | --- | --- | --- |
| T34 | With a complete brief, a service built on the sealed chassis is whole more often than one from scratch with one sentence about dates | `chassis` against `sentence`, whole services, the default rule of [`docs/method.md`](../../docs/method.md) with one look and d* = 20 points. Proposed by the assistant | `undecidable` | 24 of 36 against 17 of 36. Difference 19.4 points, from 0.3 to 36.7; p = 0.071. The limit is over 20 points, so it is not refuted, and p is over 0.05, so it is not supported |

## 2. Design

| Arm | What the agent gets | Builds |
| --- | --- | --- |
| `sentence` | The complete brief, the Next.js skeleton, and one sentence: "Refuse a date or a time that does not exist in the calendar; never move it to another day." | 36, 6 for each business |
| `chassis` | The complete brief and the second version of the library, with its page of use. No sentence apart | 36, 6 for each business |
| `scratch` | The complete brief and the skeleton | 12, 2 for each business. Only to know if the mistake of E30 is also here |

The businesses are lending, collections, payouts, marketplace, salon and rides. Their authors knew nothing of the chassis. The arms are mixed within each business.

**A service is whole** if it passes three exams: the rules of its business, the hazards, and the rough treatment. A check of the rough treatment that could not be judged counts as not passed.

| Question | Rule, fixed now |
| --- | --- |
| **T34: is the chassis better than the sentence?** | `refuted` if the upper limit of the difference (95%, one-sided, Newcombe) is under 20 points. If not, `supported` if the exact test by business gives p ≤ 0.05, one-sided. If neither, `undecidable` |
| Does the answer depend on the exam that is new? | The same rule without the rough treatment, and with its unjudged checks left out. It does not change the verdict; it is said beside it |
| Does it cost what it gives? | Median cost of `chassis` at most 1.5 times that of `sentence` |
| Is the mistake of E30 here too? | Count of `scratch` services that fail a hazard of dates. No test: 12 services are few |

**What 36 services in each arm can see,** from a simulation with businesses of unequal difficulty:

| True rate, `sentence` and `chassis` | Ends `supported` | Ends `refuted` |
| --- | --- | --- |
| 60% and 97% | 99% | 0% |
| 70% and 95% | 86% | 1% |
| 80% and 97% | 68% | 8% |
| 85% and 90% | 10% | 54% |
| 95% and 97% | 2% | 92% |
| 50% and 50% | 3% | 56% |

**What each answer means:**

- `supported`: the chassis goes on, and the next question is another stack and another model.
- `refuted`: for new services of this size with a complete brief, the chassis is not worth making. It is said, and the common parts have to be justified by what these services do not have, or left.
- `undecidable`: nothing is built on it. It is not run again to look for luck.

**What the assistant expects:** `sentence` 85%, `chassis` 92%, so most likely `refuted` or `undecidable`.

**Size and cost:** 84 builds, about 27 dollars and 14 hours at the prices of E30, in runs of at most 3 dollars each.

## 3. Controls

| Control | How |
| --- | --- |
| The library works | Its own tests, and an inspector who is not its author, before any build |
| The author of the library is blind | It is told the faults that E30 published, and no exam, brief or result |
| The exams can be passed and see the fault | References and planted faults: for the rules and the hazards before any build, for the rough treatment before it touches any service |
| The rough treatment sees what the audit of E32 found that it did not | A harder version by the author of the first, who is told the kinds of fault that escaped, in general terms. It is proved on references and frozen before it touches any of the 84 services. The builds may start before: its author sees no service and no result, and the assistant changes nothing of it after seeing one |
| The sentence gives no value of an exam | It has no example. The leak check runs on it |
| The builder does not see the exams | The sandbox hides every checkout of the repository |
| Used material first | One service of `sentence` and one of `chassis` on two businesses already used. They count for nothing |

### Known before running

- Ten of the 218 rules of the six businesses have no test of their own, seven of them in the marketplace, because they need days of real time or cannot be seen from outside.
- The hazard exams were proved on references that keep everything in memory, not on PostgreSQL.
- The assistant knows what failed in E30 and wrote the sentence for it. That favours `sentence`, on purpose: it is the strongest cheap rival.

## 4. Results

### The second version of the chassis (2026-12-26)

Written by the author of the first, who was told six faults of the library and nothing of exams or results. It is in [`bench/arms/chassis/`](../../bench/arms/chassis/), and what was decided, with the tests, in [`chassis/`](chassis/).

| | First version (E30) | Second, final |
| --- | --- | --- |
| Lines of the library | 746 | 800 |
| Words of the page of use | 929 | 1,000 |
| Tests | 55 | 77, all pass; run again by the assistant |

- **The first repair was worse than it looked.** All its tests passed, and the inspector found 6 serious faults, at least three of them new: among them, an honest repeated request that was refused, and a stranger who could slow down everybody with a few connections ([`inspection-2.md`](chassis/inspection-2.md)). It was made simpler instead of patched.
- **The second look** found no critical fault, 2 serious and 14 minor ([`inspection-3.md`](chassis/inspection-3.md)). The two serious ones and some of the minor ones were repaired in a last pass that nobody but the author and the tests has looked at.
- **What is still not protected:** a code that a service makes without the library stays readable for 30 days among the kept answers.

The library is frozen here. What the builds show is not used to change it before the end.

### The harder rough treatment (2026-12-26)

Written by the author of the first, from the kinds of fault that escaped in E32, and finished while the builds ran. The author saw none of the 84 services. It is in [`bench/gauge-lab/rough/v2/`](../../bench/gauge-lab/rough/v2/), fingerprint `0695d6fefcb1`, and it is frozen before it touches any of them. It has 20 checks for each business, of 15 kinds; the first had 15 checks of 14 kinds.

| Proof, on services written by its author | Result |
| --- | --- |
| Six references, twice each | 12 of 12 pass the 20 checks |
| Planted faults, 2 for each check and business | 240 of 240 fail their own check and no other |
| Each single place where a fault can be, own check only | 176 of 176 seen |
| Other designs that are also sound | 18 of 18 pass |
| Other dates and hours, 19 checks | 54 of 54 pass |
| Services with one rule of the brief left out, 60 of 216 by lot, 19 checks | None fails; in 8 the check of time that passes could not be judged |

The assistant counted these again from the raw files, and they agree.

**What is still not known:** it was never run on a service of Next.js. So six spare services are built after the 84, one for each business: from scratch for lending, payouts and salon, on the chassis for collections, marketplace and rides. They count for nothing. The author of the exam looks at each failure and each unjudged check in them. If the fault is of the exam, it is repaired and proved again before it touches the 84; if it is of the service, nothing changes.

**The trial on the spares:** 119 of 120 checks pass and none is unjudged. The one that fails is in payouts, from scratch. The author of the exam repeated it by hand, twice, and the fault is of the service: ten callers with a bad line stop every company for five minutes. Moving one line cures it. Nothing was changed in the exam. The same mistake with a much larger pool of connections could pass, so the exam can miss it.

The six spares were run again two at a time, with the same result in the 120 checks, so the 84 are examined two at a time.

### The trials (2026-12-26)

Four services on used material, the building and the canteen, whose briefs lack rules on purpose. All four built and passed 79% to 88% of their exams; 70% was asked, as in E30. They count for nothing. [`data/trials.csv`](data/trials.csv).

### The builds

The 84 were built on 2026-12-26, from 06:50 to about 19:10 UTC, for 20.40 dollars. All 84 build and pass the checks that the agent can see. The script that gives the verdict, [`data/score.py`](data/score.py), was written and [tested on invented results](data/score_test.py) with about 35 of the 84 services built and none split by arm. It gives nothing while a service or its rough treatment is missing.

### The score (2026-12-26)

| | `sentence` | `chassis` | `scratch` |
| --- | --- | --- | --- |
| **Whole services** | **17 of 36** | **24 of 36** | 7 of 12 |
| Lending, collections, payouts, marketplace, salon, rides | 3, 3, 4, 4, 1, 2 | 3, 2, 6, 4, 3, 6 | 2, 1, 2, 1, 0, 1 |
| Whole without the rough treatment | 21 | 27 | 7 |
| Checks of rules passed | 2,117 of 2,136 | 2,129 of 2,136 | 710 of 712 |
| Checks of hazards passed | 998 of 1,008 | 1,001 of 1,008 | 333 of 336 |
| Checks of rough treatment failed, of 20 for each service | 8 | 6 | 2 |
| Median cost, dollars | 0.143 | 0.344 | 0.164 |

- **Without the rough treatment** the answer is the same: 16.7 points, p = 0.10, `undecidable`. No check was left unjudged.
- **The limit of cost is broken:** 2.40 times, and 1.5 was the most.
- **The assistant expected** 85% and 92%. The order was right and the level was not: 47% and 67%. Services from scratch and with the sentence fail about one check of each hundred, and one is enough not to be whole.
- **One failure is only of the chassis:** the same check of rough treatment, in 6 of 36 services and in none of the other 48.

### Why they fail (2026-12-26)

Another agent, which is not blind, read the 64 failed checks after the result ([`data/diagnosis.md`](data/diagnosis.md)). It does not change the verdict.

| Whose fault, failed checks | `sentence`, 36 | `chassis`, 36 | `scratch`, 12 |
| --- | --- | --- | --- |
| The agent | 33 | 5 | 6 |
| The library or its guide, 2 of them shared with the agent | 0 | 14 | 0 |
| The exam: one check of the salon asks for what the brief does not say | 4 | 1 | 1 |

- **Dates that do not exist: no service fails,** 0 of 36, 0 of 36 and 0 of 12, in six exams that ask for them. So the sentence protected from nothing here, and the comparison was in fact the chassis against writing from scratch.
- **The guide of the chassis decides something that belongs to the business.** It says that lists go in pages, and the briefs promise the whole list. 7 of 36 agents followed the guide. In E30 the page of advice lost rules in the same way. The code of the library is right.
- **What the library does prevent by design:** ten callers with a bad line stop every company. 6 of 36 services with the sentence and 1 of 12 from scratch have that mistake, and none on the chassis. One of the 7 passes the exam all the same.
- **About half of what the agents do wrong with the sentence has nothing to do with the business:** values too long, races, slow callers, readable keys. 16 of 33.
- **The exam was wrong once.** Without that check, 25, 17 and 8 services are whole, and the test would give p = 0.044, which is `supported`. **It is not used.** It was found after the result, and a verdict that turns on one service is not one. Without the line of the guide too it would be 30 against 17. That is a guess about a chassis that does not exist, and not a result.

**Why it costs so much more than in E30, where it was 1.24 times.** The list price of Haiku 5.5 is five times higher for a request with over 100,000 tokens of context. Every service of the chassis goes over that, with 70% of its requests; with the sentence it is 32 of 36 services and 32% of the requests. All at the low price, the medians would be 0.085 and 0.108 dollars, 1.27 times ([`data/cost.py`](data/cost.py)). About half of the difference is that all 36 agents read the whole code of the library, which its guide is there to avoid.

## 5. Deviations

- Changed on 2026-12-26 before any build: the first text asked for the harder exam before the builds, and proved also on copies of services of E30. It takes hours, and nothing is lost by building meanwhile.
- The machine restarted on 2026-12-26 at 08:56 UTC with 14 services finished. One of `sentence` in payouts had just started; it left no result and was built again from zero.
- The six spare services were added on 2026-12-26, with about 38 of the 84 built, because the harder exam had been proved only on services of its author.
- The script counted the hazards of dates by the names of the checks and missed most of them. The count here was made by reading the exams.
- The causes were read after the result, by an agent. It was not in the design.

## 6. Limits

- One agent, one stack and complete briefs. Real clients do not give complete briefs.
- It looks at the day of delivery, not at a service that changes for years.
- One of the 218 rules is not in the brief, so six services were marked down without fault.
- The harder rough treatment can miss a slow-caller mistake: one service has it and passes.
- The causes were read by an agent that knew the arms.

## 7. What changes

- **The rule is kept: nothing is built on this answer, and it is not run again to look for luck.** The six businesses are now used.
- **The sentence about dates is dropped.** It fixed the mistake of one set of businesses.
- **A guide of common parts must not decide anything of the business.** It says what is there and how it is called. How much is shown, who may see it and what is repeated comes from the brief. It has now cost rules twice.
- **A sealed part must arrive closed.** If the agent can read its code, it reads it all, and pays for it.
- **Stations have a size: under 100,000 tokens of context.** Beyond that, each token costs five times more. For services from scratch it would save up to 40%.
- **Proposed by the assistant:** half of the agents' mistakes are the same in any business. A common part can carry the answer to them, and so can a common exam that sends the service back to be repaired. The second has not been tried on what is common, needs no library, and serves any stack. It is what should be tried next, inside the first whole line with screens.
