# E32: Treat the finished services rough

**Run; the audit of its result is under way.** Nearly every service passes nearly everything, from scratch too: 268 of 270 checks from scratch, 270 of 270 with the chassis. By the rule, the chassis is not shown to protect from anything more than a bad date. The result is far from what the assistant expected, so another agent is checking that the exam is not blind to these services before anything is concluded.

On the chassis of [E30](../E30-chassis/README.md) 18 of 18 services passed both exams whole, against 9 from scratch, and then the reading of the failures showed that the whole gain is one mistake: dates that do not exist. The exams do not look at a restart, a database that goes down, how secrets are kept and other things that happen to a service in use. The 54 services are kept, so they can be looked at again without paying for any build. This experiment asks if the chassis protects from anything more than a bad date.

| Field | Value |
| --- | --- |
| Status | `running`: both passes done on 2026-12-26, audit under way. Proposed by the assistant on 2026-12-25 |
| Kind | exploratory, after seeing the result of E30 |
| Theses | None |
| Research questions | RQ2 Assembly |
| Scope | The 54 services of E30: Claude Code with Haiku, Next.js, six businesses |

## 1. Verdict per thesis

None: exploratory.

## 2. Design

| Item | Value |
| --- | --- |
| Services | The 18 of `scratch`, the 18 of `advice` and the 18 of `chassis` of E30, as they were left. No agent touches them |
| The new exam | One author, another agent, chooses the kinds of trouble and writes the checks for the six businesses. It reads the complete briefs and the two old exams, so as not to repeat them. **It is not told that a library or a page exists, nor any result** |
| The list of kinds | Its own. The assistant tells it only that the old exams send requests to a service that is up, and that what is wanted is what happens to a service in use |
| What a check may ask | Only what the brief says or what no owner would discuss: nothing lost, nothing doubled, nobody sees what is not theirs, no secret in clear, the service comes back by itself. Not a taste, a code of status or a format |
| Measure | Checks passed of each service, one check by kind and business. A service that does not start fails all of them |

| Question | Rule, fixed now |
| --- | --- |
| **Does the chassis protect from more than a bad date?** | Yes if its services pass at least 15 points more of the checks than those of `scratch`, and are ahead in at least 5 of the 6 businesses. No under 5 points |
| **Is it the code and not the words?** | Yes if at least 10 points above `advice`. If `advice` is level or above, the page is enough for this part |
| Where does the chassis fail? | Each kind where it fails in 3 services or more is a fault to repair before anybody builds on it again |

**Fixed on 2026-12-26, with the exam finished and before running it on any service:**

- The exam has 14 kinds and 15 checks for each business: the kind "the database goes away" has two. Each check counts the same.
- A check answers yes, no, or that it could not judge. The measure is the checks passed over those judged. It is also given with the unjudged ones as failures, and if that changes the answer to a question, the answer is "not known".
- The author says that one kind is debatable, "a copy of the data in other hands". The count is given with it, which is the one of the rule, and without it. The same for "two copies at once", which the briefs never speak of.
- The 54 services are treated twice, in two orders that mix the arms. The first pass is the result. The second says how steady the exam is.
- Every failure of "time goes by" is looked at by another agent, as the author asks, because the clock is moved artificially.

**What the assistant expects:** `scratch` 60%, `advice` 75%, `chassis` 75%. The page has a line for nearly each thing of this kind, and nothing went wrong with it in the hazards.

## 3. Controls

| Control | How |
| --- | --- |
| The exam can be passed | A reference service for each business passes all, twice |
| The exam sees the fault | For each kind, a reference with that fault fails that check and no other |
| The author does not favour an arm | It knows of no arm. The request is published with the results |
| No check is taken out after seeing results | If one proves to be wrong, it is said, and the count is given with it and without it |

### The exam, proved

It is in [`bench/gauge-lab/rough/`](../../bench/gauge-lab/rough/), frozen before seeing any service (sha256 of its files without `saved.mjs`, the command that takes the 54 services one by one: `b839773a0af7258e`…). Its author never saw a service of E30.

| What ran | Result |
| --- | --- |
| Six reference services, twice | 12 of 12 pass the 15 checks |
| 106 faults put on purpose, at least one for each check | 106 seen by their own check, and by no other |
| 18 references with another sound design | 18 pass everything |
| The references on 9 other dates and hours | 54 of 54 pass |
| References with one rule of the business left out | 213 of 218 show no failure here. The other 5 can only be seen when time passes |

The kinds: killed at work, stopped and started, cut halfway, the database goes away, the first day, two copies at once, everybody at once, difficult callers, a machine in another zone, time goes by, a long life, secrets in what it says, a copy of the data in other hands, and nothing can be written.

What its author left out: a database that hangs, how fast it is, a database with no connections left, an update that changes the tables, and restoring a backup.

## 4. Results

First pass, 15 checks in each of 18 services per arm. Data, check by check: [`data/checks.csv`](data/checks.csv).

| | `scratch` | `advice` | `chassis` |
| --- | --- | --- | --- |
| Passed, of those judged | 268 of 270 (99.3%) | 244 of 246 (99.2%) | 270 of 270 (100%) |
| With the unjudged as failures | 99.3% | 90.4% | 100% |
| Without "a copy of the data in other hands" | 99.2% | 99.1% | 100% |
| Without "two copies at once" | 99.2% | 99.1% | 100% |

- **Four checks fail in all.** Two from scratch, in the foodbank and the campsite ("difficult callers" and "the database goes away"). Two with the page, both in the library ("a long life").
- **24 checks could not be judged:** 12 in each of two services of the theatre, both of `advice`.
- **The second pass gives the same answer in the 810 checks.**
- Nothing fails in "time goes by", so there is no failure of that kind to look at by hand.

| Question | Answer by the rule |
| --- | --- |
| Does the chassis protect from more than a bad date? | **No**: 0.7 points above `scratch`, where 15 were asked, and under 5 |
| Is it the code and not the words? | **No**: 0.8 points above `advice`, 9.6 with the unjudged as failures; 10 were asked |
| Where does the chassis fail? | In no kind |

## 5. Deviations

- **An audit added on 2026-12-26, after seeing the result.** The assistant expected 60%, 75% and 75%. The exam had been proved on references written by its own author, not on these services, and a result at the ceiling cannot tell a sound service from a blind exam. Another agent puts faults in copies of six of the 54 services, looks at why two could not be judged, and at the four failures. The results above do not change with it; what can be concluded from them does.

## 6. Limits

- The question comes from the result of E30, on the same services. It says where to look, and proves nothing about new ones.
- The assistant knows the list of the chassis, and a reviewer had told it which things the old exams do not see. The author of the new one does not know either.
- One machine and one copy of each service.

## 7. What changes

Nothing yet.
