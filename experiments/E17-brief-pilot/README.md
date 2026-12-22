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
