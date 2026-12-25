# E30: Seal the chassis, not the business

**The chassis works, by the rules written before the builds. With it, 18 of 18 services pass both exams whole. From scratch 9 of 18 do, and with one page that says the same and gives no code, 11 of 18.** Of 1,638 tests, the services of the chassis fail none. It costs 1.24 times as much as from scratch, 0.245 dollars against 0.197 in the median, and the page costs 2.2 times as much.

In [E29](../E29-idea-to-application/README.md) an agent that described a whole business in a sheet for a sealed engine lost against the same agent writing code: 0 of 18 services whole against 10 of 18. This experiment seals only what is the same in every business, 746 lines, and lets the agent write the business in code. **It is the first time in this project that sealed parts beat an agent that writes from scratch with a complete brief.**

**But what it wins is narrower than the numbers.** The nine failures of hazards from scratch are one single mistake, repeated: a date that does not exist. And 5 of the 8 rules that the page loses come from one of its lines. So two sentences, one more in the brief and one less in the page, could perhaps do much of what the library does here. That is not tried yet, and it is what comes next. It is one model, one stack and six small businesses, with exams that are used for the second time.

| Field | Value |
| --- | --- |
| Status | `reported` (2026-12-25), exploratory. Proposed by the assistant on 2026-12-25, with its rules published before any build |
| Kind | exploratory |
| Theses | None of the registry. A thesis is proposed in section 7 |
| Research questions | RQ2 Assembly |
| Scope | Claude Code with Haiku, Next.js, the six businesses of E29 stage 2 |

## 1. Verdict per thesis

None: exploratory.

## 2. Design

| Arm | What the agent gets |
| --- | --- |
| `scratch` (in the harness, `workshop`) | The complete brief and the Next.js skeleton. The arm `workshop` of E29, run again |
| `advice` (in the harness, `workshop-page`) | The same, and one page: what any sound service does without being told. No code |
| `chassis` (in the harness, `workshop-chassis`) | The same, and a small sealed library that does what the page says, with one page on how to use it. The agent cannot change the library and is free in everything else |

Six businesses by 3 runs by 3 arms: 54 builds, the arms alternating within each business. The cap of the harness, US$3 for each build. The exams are those of E29: the rules, and the hazards.

| Question | Rule, fixed now |
| --- | --- |
| **Does the chassis help?** | Yes if more of its 18 services pass both exams whole than those of `scratch`, p < 0.05 (Fisher, two-sided). No if it has as many or fewer |
| **Is it the code and not the words?** | Yes if it also has more than `advice`, p < 0.05. If `advice` is within 2 services of it or above, the page is enough for this |
| **Does it cost what it gives?** | Median cost at most 1.5 times that of `scratch` |
| **Does it get in the way?** | It does if fewer of its services pass the exam of the rules whole than those of `scratch`, by 3 or more |

**What the assistant expects:** `scratch` 10 of 18, `advice` 14, `chassis` 15. So yes to the first only by luck of the size, and no to the second. If that is what happens, the next step is not more chassis but what comes before the code and after it: what the client does not say, the screens, and the application running somewhere.

## 3. Controls

| Control | How |
| --- | --- |
| The author of the chassis and of the page is blind | Another agent, that sees no exam, no brief of the six and no result of E29. It is told what a chassis is for, and not what failed |
| **The assistant is not blind in one thing** | It knows from the diagnosis of E29 the two kinds of bad data that failed. It does not tell the author, and the request to the author is published with the results |
| The page and the library say the same | One author, one list. Each line of the page is something that the library does |
| The library works | Its own tests, and an inspector who is not its author, before any build |
| It is tried on used material | The building and the canteen. Those runs count for nothing |
| The builder does not see the exams | The sandbox hides every checkout of the repository since 2026-12-25 |

## 4. Results

### The chassis (2026-12-25)

A library of 746 lines in 8 files, with no new dependency: [`bench/arms/chassis/`](../../bench/arms/chassis/). The page has 599 words and the way of using it 929. Its author's list has 16 lines, from somebody else's things to the size of what arrives. The list, the doubts, the example and the tests are in [`chassis/`](chassis/), and the request to the author in [`data/`](data/request-to-the-author.md).

**The first version passed all the tests of its author, and an inspector found 2 critical faults, 12 serious and 18 minor** ([`chassis/inspection.md`](chassis/inspection.md)). The answer kept for one caller could reach another one, and a refused request could leave half of its writes. The author repaired both, and the serious ones in code or, two of them, partly or wholly in words. Each critical and serious one has a test that fails on the first version. The assistant ran the 55 tests again: all pass. Nobody has inspected the second version.

**What it does not do:** it cannot see that the agent forgot to ask whose a thing is, which is the first line of its own list. Many customers at the same moment on one table go one by one unless the agent steps past a piece.

**Frozen before the builds.** First, two trials on used material, the building and the canteen, for each of the two new arms. They count for nothing. The campaign goes on by itself if the four services build and pass at least 70% of the tests of their exam; if not, it stops and somebody looks. (The first text of this same day, before any build, said 80%. The briefs of those two businesses lack rules on purpose, and earlier services from scratch passed 79% to 84%.)

### The trials (2026-12-25)

The four services built and passed 79% to 86% of the tests of their exams, whose briefs lack rules. They count for nothing. [`data/trials.csv`](data/trials.csv).

### The builds (2026-12-25)

54 builds in under 9 hours, 17.21 dollars, all built and none left out or repeated. [`data/builds.csv`](data/builds.csv).

| | `scratch` | `advice` | `chassis` |
| --- | --- | --- | --- |
| **Both exams whole** | **9 of 18** | **11 of 18** | **18 of 18** |
| Exam of the rules whole | 17 | 11 | 18 |
| Exam of the hazards whole | 9 | 17 | 18 |
| Tests of the rules | 1,133 of 1,134 | 1,126 of 1,134 | 1,134 of 1,134 |
| Tests of the hazards | 495 of 504 | 503 of 504 | 504 of 504 |
| Dollars, median and mean | 0.197, 0.205 | 0.434, 0.499 | 0.245, 0.252 |
| Minutes, median | 8.2 | 11.6 | 7.8 |

| Both exams whole, of 3 | Driving school | Library | Campsite | Laundry | Theatre | Food bank |
| --- | --- | --- | --- | --- | --- | --- |
| `scratch` | 2 | 2 | 2 | 3 | 0 | 0 |
| `advice` | 3 | 0 | 3 | 2 | 1 | 2 |
| `chassis` | 3 | 3 | 3 | 3 | 3 | 3 |

| Question | Rule | Result | Answer |
| --- | --- | --- | --- |
| Does the chassis help? | More whole services than `scratch`, p < 0.05 | 18 against 9, p = 0.001 | **Yes** |
| Is it the code and not the words? | More than `advice`, p < 0.05 | 18 against 11, p = 0.008 | **Yes** |
| Does it cost what it gives? | At most 1.5 times the median of `scratch` | 1.24 times | **Yes** |
| Does it get in the way? | 3 or more fewer services with the rules whole | 18 against 17 | **No** |

- **The words and the code do not do the same.** The page nearly ends the failures of hazards, 17 whole against 9, and brings others: 7 of its 18 services fail a rule of the business, against 1 from scratch. It also makes the agent work more. The code gives the first without the second.
- **From scratch the agent repeats itself:** 9 of 18 here and 10 of 18 in E29, with nearly every rule right and one hazard failed.
- **How sure.** The three services of one business share brief and exam, so they are not 18 independent tries. By business, the chassis is ahead in 5 and level in 1, and behind in none: with only six, that alone gives p = 0.06. Six of the nine services that it gains come from two businesses, the theatre and the food bank, where from scratch fails every time.
- **The assistant expected** 10, 14 and 15, and a yes only by luck. It was wrong about the chassis and about the page.

**Checks, because the result is so round.** All 54 sessions ran the same model, `claude-haiku-5-5`. The audit of the harness has no hit, and in 2,167 calls to tools none names a folder of the repository, of the exams or of another run. The library is the same byte by byte in the 18 services, and they use it in 11 to 15 of their 14 to 19 files. 
### Why they failed, and what 18 of 18 hides (2026-12-25)

Another agent, which is not blind, read the failures and the code of six services of the chassis. It ran nothing. Its answer came in general terms, and the private detail is not published.

| Failures | Cause |
| --- | --- |
| `scratch`, 9 of hazards | **One cause.** A date that does not exist: 7 services move it to another day and accept it, and 2 refuse it with an error of the server |
| `scratch`, 1 of rules | A mistake in a sum |
| `advice`, 5 of rules | **One line of the page.** It ties the key of a repeated request to the caller, the brief ties it to something else, and the agent followed the page although the page says that the brief wins |
| `advice`, 2 of rules | Other two lines, taken further than the brief. One of them is less certain |
| `advice`, 1 of rules and 1 of hazards | One plain mistake |

- **No pass by coincidence was found:** the exams of the hazards take any refusal and look at what is left in the database.
- **The library avoids the failure of the page by its shape and not by being right.** It ties the key to the caller and to the address. In at least two businesses that is not what the brief says word by word, and no exam looks at it.
- **The exams of the hazards are blind to a restart, a database that goes down, how secrets are kept, the size of the lists and the logs.** What the library promises there is not proved here.

| Faults that no exam sees | Whose |
| --- | --- |
| The answers kept for repeated requests are stored in clear. If one of them holds the secret of a person, it stays in the database | Library |
| Those answers are thrown away only when the service starts | Library |
| The whole body is read before knowing who calls, also over the limit of size | Library |
| The tables are made with the first request, and the health call can say that all is well when they cannot be made | Library |
| A read that also writes runs twice, and nobody says it | Library |
| No list has a maximum, in the 18 services. The guide leaves it to the agent | Both |
| A narrow race in one service, two limits that do not agree in another, a refusal that nobody asked for in a third, and two that let somebody know that a record of another person exists | Agent |

**So 18 of 18 is true for what these exams measure, and it does not say that the services are ready for production.**

## 5. Deviations

- **Two numbers of the library were written in another way,** a limit in bytes and a time in milliseconds, because the leak check of the harness refuses, by coincidence, some numbers of old exams. Their values are the same but for the limit, that went from 1,000,000 to 1,048,576.
- **While it looked for its own processes, the author saw the command line of the campaign that was running,** with the name of a business that is not of this experiment. The code was already written.

## 6. Limits

- The exams of the six businesses are used for the second time. Their authors knew of no engine and of no chassis.
- 18 services per arm: it sees a difference of 7 or 8 and nothing finer.
- The brief is complete. No client is like that, and it is said in E23.
- There are no screens.
- Haiku only.

## 7. What changes

- **By the rules written before the builds,** the common part goes in sealed code and the business is written by the agent on top of it. It confirms the correction of [`docs/factory.md`](../../docs/factory.md) in this scope.
- **It does not open a gate.** It is exploratory. **Proposed as a thesis:** with a complete brief, an agent that builds on a sealed chassis delivers more whole services than the same agent from scratch, at no more than 1.5 times the cost. To confirm it: an arm from scratch with one sentence about dates, which is the cheapest rival, exams with more kinds of hazards, a restart among them, businesses that nobody has used, written by authors who do not know the chassis, with the size and the rule fixed before.
- **Before that, the library is repaired** of the five faults of the table, and inspected again.
- **It says nothing of what the client does not say,** which is still where most is lost ([E23](../E23-what-to-ask/README.md), [E28](../E28-larger-model/README.md)), nor of the screens.
