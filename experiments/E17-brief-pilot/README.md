# E17: What the client did not say

**Exploratory.** Claude Code with Haiku builds the same service from a short brief, as a client would write it. The brief says what the shop needs and leaves out what breaks such a service in production. The question is who covers what nobody asked for: the agent alone, a list of risks, or a verified piece. No thesis gets a verdict here, and no run is ever added to confirmatory data.

| Field | Value |
| --- | --- |
| Status | `reported` (exploratory) |
| Kind | exploratory |
| Dates | Designed 2026-12-22, before any run of this task. Ran the same day |
| Theses | None. It informs [E05](../E05-line-vs-workshop/README.md) (T14, T15, T16) |
| Scope | Next.js; Claude Code with Haiku; one brief of a checkout service |
| Tag and hash | No tag. The hash of each phase is in section 4 |

## 1. Verdict per thesis

None. An exploratory run gives no verdict.

## 2. Design, written before the data

### Why this experiment exists

The shakedown of [E16](../E16-agent-pilot/README.md) ended with both arms correct, 74 of 74. That task writes every rule down, down to the error codes. An agent that receives a complete specification may need no piece. A client does not write a complete specification. **This task was designed after seeing that result, and because of it**, while the pilot of E16 was still running. It is a second question, not a replacement: E16 is reported whatever it says.

### Who decided what

The owner asked for iterations with Haiku, for numbers and for counter-proposals (2026-12-22, see E16). The assistant chose everything below. The owner has not confirmed it.

### The task

[`brief.md`](../../bench/task/brief.md): products, customers, checkout, cancellation, payment events and a sales summary. The shape of every call is written, so that a test can call it. What is missing is what an experienced engineer would add without being asked: what happens with simultaneous purchases, repeated or forged events, or the order of somebody else. The brief says that real customers will pay through the service and that it has to be ready for production.

The discount rule, the cancellation and the sales summary differ from the piece, so installing the piece is not enough.

### The arms

| Arm | What the agent has |
| --- | --- |
| `workshop` | The starting project, the brief, a database, a mock payment provider and a shell |
| `checklist` | The same, plus seven lines of text with the risks that the piece covers ([`checklist.md`](../../bench/arms/checklist.md)) |
| `line` | The same as `workshop`, plus the local catalog (Engram) with the piece `checkout`, unchanged since E16 |

`checklist` is the counter-proposal. If the value of a piece is what it knows and not its code, seven lines of text give the same and cost almost nothing to write. If `checklist` equals `line`, the catalog of code has no reason to exist in this case.

### The judge

`bench/suites/brief.mjs`, written on 2026-12-22 by another agent that read the brief and the test helpers, and no arm, piece, reference or other suite. `functional` tests what the brief says. `hazards` tests what it leaves out, each one backed by a public source. A test may not fail a service for a legitimate choice of design. The assistant has not read the suite.

### A bias that stays, and is declared

The assistant knew the piece when it wrote the brief, and the piece was written for a checkout. The test asks whether a piece that fits helps. It says nothing about finding the piece in a large catalog, or about a task that the catalog does not cover.

### What is measured

A run is correct when it passes both suites whole. First: correct runs, dollars per run and per correct run, silent defects. Then: the share of `functional` and of `hazards` passed, output tokens and minutes.

### Phases

1. **Shakedown,** one run per arm. Shown, never counted.
2. **Pilot,** five runs per arm on a fixed hash.

### How the pilot is read, fixed before it runs

| Case | Condition | What it leads to |
| --- | --- | --- |
| The agent already knows | `workshop` is correct in 4 or 5 of 5 | The hazards are common knowledge for the model. The piece can only win on cost |
| The text is enough | `checklist` has at least as many correct runs as `line` minus 1, and `workshop` at least 3 fewer than `checklist` | Counter-proposal wins: keep the knowledge, drop the code |
| The code adds something | `line` has at least 3 more correct runs than both others | Design the confirmatory run with other briefs |
| Cost only | Correct runs differ by 1 or less, and `line` costs at most 70% of the cheapest other arm | The promise is cost and not correctness |
| Neither | Anything else | Say so |

With 5 runs per arm only very large differences show. 5 of 5 against 0 of 5 is the kind of result that says something; 4 against 2 is not.

The iteration rules of E16 hold here too.

### Expectation of the assistant, before any run

`workshop`: 0 to 2 correct of 5, with most of the hazards covered and one or two missing. `checklist`: 2 to 4. `line`: 3 to 5, at about 70% of the cost of `workshop`.

### Added before any run, after the controls

The controls found a defect in the piece (section 3). The piece stays as it was, because correcting it now would use what the judge revealed. So a run of `line` that keeps the defect is not correct. Two counts are reported: **correct** (all 34 tests), which decides the table above, and **correct apart from the known defect** (the other 33), which shows whether anything else went wrong. The second one is description and is given for every arm.

## 3. Controls

All of them ran on 2026-12-22, without a model.

| Control | Result |
| --- | --- |
| The suite against a correct and a careless service, both written by its author in memory | 34 of 34, three times. The careless one passes 16 of 16 of `functional` and 0 of 18 of `hazards` |
| Reference of the brief on PostgreSQL, first try | **37 of 38.** One hazard failed, see below |
| Reference, after its correction | 38 of 38, twice (4 smoke, 16 `functional`, 18 `hazards`) |
| **The piece, installed and not touched** | 23 of 38: it fails 7 tests of `functional` and 8 of `hazards`. One of the eight is the defect below. The assistant did not read the other tests; the piece has no cancellation, no sales summary and another discount, which would explain them |
| The prompts of the arms differ in one part, and the brief does not name the hazards | Unit test |

**The verified piece had a defect.** With a quantity larger than the integer of the database, the service answers 500 where it should refuse the request. Nothing moves in the database. The piece passes 61 of 61 tests written by two authors, and it is the reference of every Next.js run before this one. An independent suite that looks for hazards found it on its first run. The author of the suite confirmed that the test is fair. The reference of the brief is corrected; the piece and the old reference are not.

## 4. Results

Claude Code 2.1.354, model `haiku` (`claude-haiku-5-5`), catalog in Engram 3.8.0, native runtime. Data: [`data/`](data/). The parts below are in the order in which they were written.

### Shakedown, not counted

Hash `b189a94ee2ae8e05`. One run per arm. `workshop`: 34 of 34, US$0.042. `checklist`: 34 of 34, US$0.052. `line`: 33 of 34, US$0.014. The test that `line` fails is the known defect of the piece.

### Iterations written before any run of the pilot ended

The shakedown already points somewhere, so what comes next was written while the first run of the pilot was going.

1. **A second judge, for every arm.** Another agent writes a harder suite (`bench/controls/hazards2.mjs`) from the brief alone, without seeing the first suite, the piece or any result. It judges the services that the pilot leaves saved. It costs no model run. It answers whether the arms differ in something that the first suite does not look for.
2. **The piece corrected.** Version 1.0.1 of the piece refuses the quantity that broke it, and `line` runs 5 more times. The other arms do not run again. This was tuned with the judge of this experiment, so a pass on that test proves nothing about the piece. What it measures is the cost of a line whose piece is right, and that one correction in the catalog reaches every later service.

**How the second judge is read, fixed before it ran on any service.** It has 25 tests. Its author validated it on services in memory: a correct one passes 25 of 25, 11 legitimate variants of design too, and each of 32 planted defects is caught. It first runs on the reference of the brief. An agent that does not know which arm produced what decides, for each test that fails anywhere, whether the test is fair. An unfair test is dropped for every arm. The measure is the number of real defects per service in each arm. There is no threshold: it is description.

### Pilot, 5 runs per arm

Hash `b189a94ee2ae8e05`. The commands of the 15 runs are clean of the judge.

| | `workshop` | `checklist` | `line` |
| --- | --- | --- | --- |
| **Correct runs** (34 of 34) | **4 of 5** | **4 of 5** | **0 of 5** |
| Correct apart from the known defect | 4 of 5 | 4 of 5 | 5 of 5 |
| Silent defects | 1 | 1 | 5 |
| What the brief says (`functional`) | 100% | 100% | 100% |
| **Dollars per run** (range) | 0.041 (0.035 to 0.047) | 0.051 (0.045 to 0.059) | **0.019** (0.016 to 0.022) |
| Output tokens | 47,468 | 57,746 | 17,460 |
| Minutes of the agent | 3.6 | 4.4 | 1.6 |

`line` costs 46% of `workshop` and 37% of `checklist`. Its dearest run costs less than the cheapest run of the others (permutation test 2/252 = 0.008 against each one, description).

**By the count fixed before the run, `line` is last: every one of its five services is defective.** All five have the defect that the piece brought. The agent installed the file and never doubted it.

**The two failures outside `line` are one mistake.** Inside a transaction, the code asks the pool for a second connection. When enough repeated purchases arrive together, each request holds one connection and waits for another, and nobody moves. The services with the mistake are run 3 of `workshop` and run 3 of `checklist`. The first has no time limit on the wait, so **the whole shop stops answering and does not come back**. The second gives errors for five seconds. Both agents finished saying that every check passed. The one of `workshop` wrote that it had tried repeated purchases, with five at a time. Its pool had ten connections.

### Reading, by the table fixed before the run

**"The agent already knows".** `workshop` is correct in 4 of 5, so the hazards are common knowledge for this model, and the piece can only win on cost. The list of risks did not help either: the same 4 of 5, for more money.

The expectation of the assistant was wrong in the three arms: it said 0 to 2 for `workshop` and 3 to 5 for `line`.

### The second judge, on the 15 services of the pilot

Data: [`second-judge.csv`](data/pilot-1/second-judge.csv). The first pass of this control said "not built" for the 15 services. That was a mistake of the script: the copies kept the mark of a finished install without the dependencies. It was corrected and everything was judged again.

An arbiter, another agent, received the services with random labels and read the code of the ones that fail. It judged every test fair. It could not know the arm from the label, but the five services of `line` share their files, so it saw that they belong together.

| Defects per service, after grouping by cause | `workshop` | `checklist` | `line` |
| --- | --- | --- | --- |
| Serious: money, stock or the shop down | **2 of 5 services** | 1 of 5 | **0 of 5** |
| Slight: a 500 instead of a refusal, nothing stored | 1 in each service | 1 in each, and 2 in one | **3 in each service** |

- **Serious.** `workshop` 3 and `checklist` 3 are the block of connections already described (the one of `checklist` recovers alone, so the arbiter calls it medium). `workshop` 1 is new: a payment that arrives after the units were released takes them again without looking whether they are still there, and sells the same units twice.
- **Slight.** All fifteen services answer 500 to a character that the database cannot store. The five of `line` add two more, both from the piece: numbers and texts too large.

With 5 services per arm, 2 against 0 is not a difference that can be told from chance.

**What it says, together with the first judge.** The defects of the agent are different in every service, and some are serious. The defects of the piece are the same in every service, and so far slight. The first kind has to be looked for in each service. The second is found once and corrected once.

### Iteration 1: the piece corrected

Version 1.0.1. One rule in the error handler of the piece: a value that the database refuses is an error of the client (422) and not of the server (500). It covers the three slight defects at once. The reference passes 61 of 61 of the base task, 86 of 86 of the extended one, 38 of 38 of the brief and 25 of 25 of the second suite. Only `line` runs again, 5 times. As written before, a pass on those tests proves nothing about the piece.

**Result.** Hash `e75ec09203092f42`. `line` with the piece 1.0.1: **5 of 5 correct**, no silent defect, US$0.021 per run (0.016 to 0.029), 1.7 minutes. That is 52% of the `workshop` of the pilot. In the second suite, four services pass 25 of 25 and one passes 24. Data: [`data/iteration-1/`](data/iteration-1/).

**The test that failed once led to a fourth defect of the piece.** The same service passes it in some passes and fails it in others. The arbiter and the assistant read the same cause in the code: a purchase locks its products in one order, and the return of units locks them in another. Two of them can wait for each other in a circle (a deadlock). PostgreSQL breaks the circle by aborting one, and the service answers 500. The stock stays right and a retry works, so it is medium. The piece had it from the first day. The single pass over the 15 services had not shown it, so the count of `line` above rises to 4 defects per service, one of them medium. With 20 passes per service, it appears in 5 of 100 passes of the `line` services of the pilot, in 1 of 100 of `workshop`, in 0 of 100 of `checklist` and in 0 of 100 of iteration 1.

**The first correction was wrong.** The assistant made the transaction try again after a deadlock. The reference went from 2 failures in 20 passes to 11 in 100: the retries met each other again. That version was never run with a model. The correction that stayed removes the cause: purchase and return lock the products first, in the order of their sku, through one function. 100 of 100 passes, and the log of PostgreSQL has no deadlock.

### Iteration 2, written before it runs

Version 1.0.2 of the piece, with that correction. The references pass 61 of 61, 86 of 86, 38 of 38 and 25 of 25. `line` and `workshop` run 5 more times each, interleaved, on one hash. `workshop` runs again so that the two arms are compared on the same hash and its serious defects are counted over 10 services and not 5. Both suites judge the ten services, and the second one adds 20 passes of the test of the deadlock.

What is expected: `line` 5 of 5 with no serious defect, at 45 to 60% of the cost; `workshop` 3 to 5 of 5, with one or two serious defects.

**Result.** Hash `bdb284ae2421bb76`. Data: [`data/iteration-2/`](data/iteration-2/).

| | `line`, piece 1.0.2 | `workshop` |
| --- | --- | --- |
| **Correct runs** (34 of 34) | **5 of 5** | **3 of 5** |
| Whole second suite (25 of 25) | 5 of 5 | 0 of 5 |
| Passes of the deadlock test | 100 of 100 | 98 of 100 |
| **Dollars per run** (range) | **0.015** (0.014 to 0.018) | **0.041** (0.031 to 0.048) |
| Minutes of the agent | 1.3 | 3.6 |

`line` costs 37% of `workshop`. The two failures of `workshop` are serious and real, by the same arbiter with new random labels. In run 3 a payment event repeated many times at once hangs the whole shop: the block of connections again, now in another place. In run 5 a payment that arrives for a cancelled order marks it paid and leaves its units on sale.

### What no suite could see: the piece loses the charge

The table above looks like a win. It is not the whole truth. The arbiter was also asked to read the code of the ten services for serious defects that no test had caught. It found one **in the piece**: when the payment provider does not answer, the service tells the customer that the order is accepted, and never asks for the charge again, not even when the same purchase is repeated. The order keeps its units and nobody pays. The three suites use a mock provider that never fails, so they could not find it.

The assistant wrote a control for it, [`bench/controls/outage.mjs`](../../bench/controls/outage.mjs): the provider fails during a purchase, comes back, and the same purchase is sent again. It ran on every service of the pilot and of the two iterations. Data: [`data/outage.csv`](data/outage.csv).

| | Services that lose the charge |
| --- | --- |
| `workshop` | **0 of 10** |
| `checklist` | **0 of 5** |
| `line`, pieces 1.0.0 to 1.0.2 | **9 of 15** |

In the other six services of `line`, the agent noticed the defect and corrected the piece without being told. **The agent alone never makes this mistake. With the piece in front, it trusts it and makes it in 9 of 15.** The same control on the services of [E16](../E16-agent-pilot/README.md#correction-of-2026-12-22-after-e17) gives 5 of 5 with the piece and 0 of 5 without it. Together: 14 of 20 against 0 of 20.

### Serious defects so far, with every judge together

| | Services with a serious defect | Which |
| --- | --- | --- |
| `workshop` | 4 of 10 | Two shops that hang, two that sell units twice. Different code each time |
| `checklist` | 0 of 5 | One more has the block of connections and recovers alone in five seconds |
| `line`, pieces 1.0.0 to 1.0.2 | **9 of 15** | The same one in the nine |

**This corrects what this record says above,** in "The second judge": that the defects of the piece are "so far slight". They were slight for the judges of that moment.

### Iteration 3, written before it runs

Version 1.0.3 of the piece. The charge is asked again when the purchase is repeated, and an order without its charge is answered with 502 and not as accepted. A payment that arrives for a closed order leaves a line in the log. The references pass 61, 86, 38 and 25 of 25, 50 of 50 passes of the deadlock test and 3 of 3 of the outage. `line` runs 5 more times and every judge runs on the result. It is the last iteration: from here on, more runs on this brief only tune the piece to it. As before, a pass is not evidence that the piece has no other defect. Four rounds of review found one each time.

**Result.** Hash `838e48f9f06fa60e`. Data: [`data/iteration-3/`](data/iteration-3/). `line` with the piece 1.0.3: **5 of 5 correct**, 25 of 25 of the second suite in the five, 100 of 100 passes of the deadlock test, and no service loses the charge. US$0.019 per run (0.016 to 0.021), 1.6 minutes. That is 47% of the mean of the ten runs of `workshop`.

### The whole campaign

| Arm | Runs | Correct | Dollars per run | Serious defect, with every judge |
| --- | --- | --- | --- | --- |
| `workshop` | 10 | 7 | 0.041 | 4 |
| `checklist` | 5 | 4 | 0.051 | 0 |
| `line`, 1.0.0 | 5 | 0 | 0.019 | 4 |
| `line`, 1.0.1 | 5 | 5 | 0.021 | 2 |
| `line`, 1.0.2 | 5 | 5 | 0.015 | 3 |
| `line`, 1.0.3 | 5 | 5 | 0.019 | 0 found by the tests, see below |

The dearest of the 20 runs of `line` (0.029) cost less than the cheapest of the 10 of `workshop` (0.031).

### A last reader, on the piece 1.0.3

Another agent, new to the project, read one of the last services against the brief and looked for serious defects. It found none in what had been corrected: overselling, lock order, repeated purchases and events, returned units. **It still found two:**

- **High.** A payment that succeeds after the order was cancelled is ignored, with one line in the log. The customer paid, and nothing says that the money must go back. The brief does not say what to do. The suites accept it, and three services of `workshop` in iteration 2 do the same.
- **Medium.** When the provider is down and the customer gives up, the order keeps its units until somebody cancels it.

Neither was corrected. This reader did not read the services of the other arms, so the finding does not compare them. It says that "no serious defect found" in the table means **by the tests**.

## 5. What it means

1. **The saving is real in this task and it is large.** About half the money and half the time, in four versions of the piece and with the two tasks of E16 and E17. It is the only result that did not change in any iteration.
2. **A piece is not safer because it is called verified.** It passed 61 of 61 tests and had five defects, one of them serious. The agent trusted it: where it wrote the code itself, it never lost a charge; with the piece in front, it did in 9 of 15 services.
3. **What a piece gives is one place to correct.** Three corrections of the piece, and the next services came out without the defect. The serious defects of the services written from scratch are of two kinds, but each one is in code of its own and has to be looked for again.
4. **The list of risks did not help.** `checklist` was right as often as `workshop` in the pilot and cost more. What the agent lacks is not knowledge of the risks. It named them, wrote code for them and got it wrong in a detail that its own tests did not reach.
5. **What found every defect was a judge that was not the author.** This holds for the piece and for the services from scratch. The most valuable part of the project may be the gauge, and not the catalog.

## 6. Limits

- One brief, one stack, one model, one piece that fits. The catalog has no other piece.
- 5 runs per version. The services of one version share its defects, so they are not independent.
- **The piece was corrected with these same judges.** The row of 1.0.3 says that the known defects are gone. It does not say that there are no others.
- `workshop` had no iterations. The same reviews could improve a prompt for it, and nobody tried.
- The control of the outage was written by the assistant, which knew the piece and knew that it would fail it. The services from scratch pass it whole.
- The arbiter was an agent, not a person. It read code and did not run it. The services of `line` share files, so it could tell that they belong together.
- The assistant read the messages of some failing tests of `brief.mjs` while it looked for the cause of a hang, after the pilot had ended.
- The cost of reviewing the piece (three agents that wrote or judged suites, and the time of the assistant) is not in the numbers. It is many times the cost of one service.

- **Added on 2026-12-22, after the report.** The sandbox hid the repository but not `/tmp`, where services of earlier runs and files of earlier agents stayed. The transcripts of the 50 runs of E16 and E17 were searched: no command listed `/tmp` or opened those folders. No number changes. Since E18 the agent gets an empty `/tmp`.

## 7. What changes

- Proposed: [E18](../E18-cost-and-serious-defects/README.md), confirmatory, with several briefs and pieces, and an arm from scratch with an independent gauge.
- Proposed: a procedure of admission for pieces. Two suites of different authors, repeated passes, a reader who looks for serious defects, and the failure of each external service.
- The other references (Django, Spring Boot, Laravel) were not reviewed for these defects. Their charge code follows the same task and may lose the charge too.
