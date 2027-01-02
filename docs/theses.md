# Thesis registry

On 2026-11-30, one thesis is supported (T22) and two are refuted (T11 and T25). T22 and T11 hold for one 7B model (Qwen2.5-Coder) and T25 for one 9B model (Qwen3.5), on two stacks (Next.js and Django) and five slots. Of 28 theses, 5 ended undecidable (T1, T2, T3, T12, T13), 2 were superseded, 3 were discarded before running, 1 is supported, 2 are refuted and 15 are proposed. T27 and T28 were registered on 2026-11-29.

| Status | Theses |
| --- | --- |
| `supported` | T22 |
| `refuted` | T11, T15, T25, T29 |
| `undecidable` | T1, T2, T3, T12, T13, T16, T30 |
| `superseded` | T4 (by T20), T5 (by T17) |
| `discarded` | T8, T9, T10 |
| `proposed` | T6, T7, T14, T17, T18, T19, T20, T21, T23, T24, T26, T27, T28, T31, T32, T33, T34 |

## How to read this registry

- Statuses and rules are defined in [`method.md`](method.md#theses). Numbers are never reused.
- A criterion is written before the run it judges. A run that misses its criterion is published anyway.
- There is one table per research question (`RQ`).
- Each criterion is a faithful translation of the earlier record, [`context.md`](context.md), except where a note below says it was revised (T11 to T13, T15). The tag at its end gives its state: **fixed** (frozen before the run), **proposed** (the owner has not confirmed it) or **not set**.
- Who set each criterion, and when, is in [Who set each criterion](#who-set-each-criterion).
- Experiment records are in [`../experiments/`](../experiments/).

Terms used in the criteria:

| Term | Meaning |
| --- | --- |
| `hidden`, `hidden2` | The two hidden suites: 23 tests since 2026-11-30 (21 when E04 and E14 ran), and 26 tests written independently from the task alone |
| Correct run | A run that passes every test of `hidden` and of `hidden2` |
| `bare`, `docs`, `tests`, `of-spec`, `of-code` | Arms of E01, defined in [`../bench/README.md`](../bench/README.md) |
| `of-kit` | Arm proposed for Round 2 and never built: the tool installs the whole piece with its adapter for the stack, and the model gets the contract of the gaps and the public tests. Planned first for Next.js and Django |
| `kit-bare`, `kit-tests` | Arms of E04: the tool installs the service and the model fills one slot |
| `workshop`, `workshop-gauge`, `line` | Arms of E05, all inside the same stack: from scratch, from scratch with the visible gauge, and pieces installed deterministically with the model filling the gaps |
| `kit-rule`, `kit-frame`, `kit-params` | Arms of E12, with `kit-bare` as the first rung: `kit-rule` is `kit-bare` with the task paragraph copied word for word next to the gap; `kit-frame` is the same rule, and the model writes only the body of the function; `kit-params` is a parametrized function that the piece ships with no default values, and the model writes only the values |
| `whole`, `all-at-once` | Arms sketched for E13: the service asked for whole, and every slot filled in one run with no gauge between them |
| `full`, `index`, `similarity` | Arms of E09: every piece card in the prompt, one line per piece followed by a fetch of the full card, and the top cards by embedding similarity |
| Slot | A gap as the bench cuts it: one pure function with one business rule |

## RQ1 Gauge

Does a gauge the model can see make the gaps it fills correct, and does it matter who wrote the gauge?

| # | Thesis | Primary comparison | Criterion | Status | Experiment |
| --- | --- | --- | --- | --- | --- |
| T11 | Having the gauge in view improves correctness when filling a slot | `kit-tests` against `kit-bare` | Exact conditional Cochran-Mantel-Haenszel test stratified by stack and slot, one-sided alpha 0.025: `supported` needs a significant test and a positive observed difference in every stack; `refuted` when the Newcombe upper limit of the difference is below d*, with d* = 30 percentage points. One look of 5 runs per cell (100 runs), proposed after the exploratory campaign. **Fixed on 2026-11-21 by the tag `prereg/E04`. Proposed by the assistant on 2026-11-18, replacing the criterion of 2026-11-11, and confirmed by the owner on 2026-11-21.** See [the note on T11](#t11-was-revised-on-2026-11-18) | `refuted` on 2026-11-22 | [E04](../experiments/E04-slot-gauge/README.md) |
| T12 | A gauge that does not cover the subtle rule gives false confidence | Inside `kit-tests`, discount slot: visible checks against hidden tests | Secondary, discount slot, `kit-tests` only. False confidence = runs where the gauge passes and the judge fails, divided by runs where the gauge passes. `supported` when the Clopper-Pearson lower limit (95%) is above 0.5, `refuted` when the upper limit is below 0.5, otherwise `undecidable`; "not estimable" when no run passes the gauge. The public test P1 does not exercise half-to-even rounding. With about 10 to 12 runs it will often be `undecidable`. **Fixed on 2026-11-21 by the tag `prereg/E04`. Proposed by the assistant on 2026-11-18, replacing the criterion of 2026-11-11, and confirmed by the owner on 2026-11-21.** | `undecidable` on 2026-11-22 | [E04](../experiments/E04-slot-gauge/README.md) |
| T13 | The gauge does not make the result more expensive | `kit-tests` against `kit-bare`, tokens per correct run | Secondary. Ratio of tokens per correct run, `kit-tests` over `kit-bare`, with the interval of the statistics tool. `supported` when the upper limit is below 1, `refuted` when the lower limit is above 1, otherwise `undecidable`. If either arm has no correct run, only a one-sided statement is made and the verdict is `undecidable`. **Fixed on 2026-11-21 by the tag `prereg/E04`. Proposed by the assistant on 2026-11-18, replacing the criterion of 2026-11-11, and confirmed by the owner on 2026-11-21.** | `undecidable` on 2026-11-22 | [E04](../experiments/E04-slot-gauge/README.md) |
| T22 | With the gauge in view, the pass or no-pass decision at the end of a run agrees with the judge more often | `kit-tests` against `kit-bare`, on the outcome "the decision is right": the run passed its visible checks and is correct, or did not pass them and is wrong | The same test, strata, alpha and d* = 30 points as T11, on that outcome. The four classes of runs are reported per arm (delivered correct, known failure, silent defect, false rejection), because a gauge that always fails would also score well on wrong runs. **Fixed on 2026-11-21 by the tag `prereg/E04`. Proposed by the assistant on 2026-11-18, from the E04 exploratory campaign (8 of 10 against 5 of 10, not counted as evidence), and confirmed by the owner on 2026-11-21.** | `supported` on 2026-11-22 | [E04](../experiments/E04-slot-gauge/README.md) |
| T18 | A gauge written by someone else detects more than one written by the same model | An arm where the agent writes its own tests against an arm with an independent gauge | To be fixed after the exploratory run. The report also counts the runs that pass every visible example and fail the hidden suite. **Not set** | `proposed` | [E07](../experiments/E07-independent-gauge/README.md) |
| T26 | A gauge written independently from the contract of the piece lets through fewer real wrong answers than the current 12 checks, with the same model | The wrong answers of the E04 confirmatory campaign, replayed against the `public` gauge (the 12 checks of E04) and against an `independent` gauge. Outcome: the share of wrong answers that pass the gauge | To be fixed before any confirmatory replay. **Not set.** Proposed by the assistant on 2026-11-22, at the owner's request of that day | `proposed` | [E11](../experiments/E11-gauge-replay/README.md) |

T26 differs from T18 in what it measures. T18 compares a gauge the agent wrote for itself with an independent one, during a run. T26 measures gauges on answers that already exist, with no model call.

Since 2026-11-29 E11 has two stages. Stage 1 is rule coverage of the gauges: mutants of the reference with one rule removed, plus the distinct wrong answers of E04, judged by the 4 basic checks, the 12 public checks and the hidden judge. It uses no model and has no criterion, and it is not a thesis. Stage 2 is the replay of T26, unchanged, after stage 1. The owner approved stage 1 on 2026-11-29; its design details are a proposal of the assistant. Stage 1 ran on 2026-11-30 and is reported in the record of E11. It changes the status of no thesis.

## RQ2 Assembly

Does the line (assembling verified pieces) reach correct software more often than the workshop (writing from scratch), and at what cost?

| # | Thesis | Primary comparison | Criterion | Status | Experiment |
| --- | --- | --- | --- | --- | --- |
| T1 | With the piece, a small model reaches correct software spending less | `of-spec` against `tests` | In each stack, `of-spec` passes more hidden tests (`hidden`, mean per run) than `tests` and spends at least 30% fewer tokens per passed test. **Fixed** | `undecidable` | [E01](../experiments/E01-pilot-full-task/README.md) |
| T2 | With the piece it comes out correct the first time | `of-spec` against `tests` | In each stack, `of-spec` has more 100% correct runs than `tests`. **Fixed** | `undecidable` | [E01](../experiments/E01-pilot-full-task/README.md) |
| T3 | The judge is not biased in favour of the piece | `of-spec` against `tests`, on `hidden2` | In each stack, `of-spec` also beats `tests` on the `hidden2` mean. **Fixed** | `undecidable` | [E01](../experiments/E01-pilot-full-task/README.md) |
| T8 | With the piece assembled by the tool, a small model reaches correct software | `of-kit` against a fixed threshold, with no comparison arm | In each stack, `of-kit` passes on average at least 90% of `hidden` and of `hidden2`. **Proposed, never fixed** | `discarded` | [E02](../experiments/E02-no-model-controls/README.md) |
| T9 | Assembling is cheaper than fabricating | `of-kit` against the best from-scratch arm | In each stack, `of-kit` spends at most 30% of the tokens per passed test of the best from-scratch arm. If no from-scratch arm passes tests, it is reported as "only by assembling does one reach correct software". **Proposed, never fixed** | `discarded` | [E02](../experiments/E02-no-model-controls/README.md) |
| T14 | The line reaches correct software more often than the workshop | `line` against `workshop` | `line` has at least 20 percentage points more correct runs. **Proposed** | `proposed` | [E05](../experiments/E05-line-vs-workshop/README.md). [E18](../experiments/E18-cost-and-serious-defects/README.md) describes it, without the size for a verdict: 13 of 33 against 0 of 33 |
| T15 | Assembly adds something beyond the gauge | `line` against `workshop-gauge`, in the same stack | `line` has more correct runs, or the same number with a lower cost per correct run. **Proposed**, carried over from the earlier wording, see [the note on T15](#t15-was-revised-on-2026-11-17) | `refuted` | 2026-12-23, coding agents (Haiku), Next.js, three briefs: 13 of 33 correct against 30 of 33. [E18](../experiments/E18-cost-and-serious-defects/README.md), for coding agents. [E05](../experiments/E05-line-vs-workshop/README.md) is the earlier design |
| T16 | The line does not make the result more expensive | `line` against `workshop`, cost per correct run | `line` spends at most the same as `workshop` per correct run, in tokens and in dollars. **Proposed** | `undecidable` | 2026-12-23: the workshop had no correct run. [E18](../experiments/E18-cost-and-serious-defects/README.md), for coding agents. [E05](../experiments/E05-line-vs-workshop/README.md) is the earlier design |
| T28 | A line of many stations with a gauge between them delivers more correct services than asking for the whole service, and it does not stop when a station fails | The service built station by station, with a gauge after each one, against the service asked for whole | **Not set.** Stated by the owner on 2026-11-22 with what would refute it and one condition, see [the note on T25, T27 and T28](#the-three-theses-of-2026-11-22) | `proposed` | [E13](../experiments/E13-full-line/README.md) |
| T29 | Where the catalog has a piece for the service, assembling costs at least 20% less | `line` against `workshop`, dollars per run, in the briefs with a piece | The upper limit of the 95% interval of the ratio is under 0.80, and the ratio is under 1 in every such brief. **Fixed** by the assistant on 2026-12-22, under the owner's authorization to run E18 without asking | `refuted` | 2026-12-23: 1.84 times the cost (1.50 to 2.28). [E18](../experiments/E18-cost-and-serious-defects/README.md) |
| T30 | An independent gauge that the agent can run while it works reduces the services with a serious defect | The arms with a gauge against the arms without it | Fewer services with a serious defect, by the exact stratified test. **Fixed** by the assistant on 2026-12-22, under the same authorization | `undecidable` | 2026-12-23: 5 of 66 against 3 of 66. [E18](../experiments/E18-cost-and-serious-defects/README.md) |
| T31 | From the same brief, an agent that writes only the business rules gets a better gauge than one that writes the checks by hand, at no greater cost | Arm `contract` against arm `free`: planted defects caught, sound services passed, dollars | Not set. Proposed by the assistant on 2026-12-23 | `proposed` | [E19](../experiments/E19-who-writes-the-gauge/README.md) |
| T32 | An agent that builds with a gauge made from rules that an agent like itself wrote from the same brief gets correct services more often than without a gauge, and the total cost, rules included, stays under twice the cost from scratch | Arm `workshop-contract` against arm `workshop`: correct runs, dollars of the build plus the contract and its panel | Not set. Proposed by the assistant on 2026-12-23 | `proposed` | [E20](../experiments/E20-building-with-its-own-gauge/README.md). [E21](../experiments/E21-building-an-unseen-business/README.md), exploratory: 15 of 16 correct against 4 of 16, most of it by one trap that is not a rule, at more than twice the cost. [E22](../experiments/E22-gauge-or-list/README.md), exploratory: 4 of 8 with the gauge and 3 of 8 without it |
| T33 | A service made by sealed machines from an order that an agent fills in is correct more often than one that the same agent writes from scratch with the same words and the same gauge, and costs less | The order for the engine against `workshop` with a gauge, on businesses that the engine was not made for | Not set. The philosophy is the owner's; the thesis was written by the assistant on 2026-12-24. Its first stages, on paper and with the engine, have their own numbers. The rules of stage 2, which tests it, were published before its first run on 2026-12-25. Evidence against, exploratory: 0 of 18 against 10 of 18, at 3.3 times the cost | `proposed` | [E29](../experiments/E29-idea-to-application/README.md) |
| T34 | With a complete brief, a service that an agent builds on a sealed library of common parts (the chassis) is whole more often than one that the same agent writes from scratch with one sentence about dates | Arm `workshop-chassis` against arm `workshop-sentence`: services that pass the rules, the hazards and the rough treatment | d* = 20 points, one look, 36 services for each arm. Proposed by the assistant on 2026-12-26, not confirmed by the owner | `proposed` | [E33](../experiments/E33-chassis-or-sentence/README.md), exploratory: `undecidable` by the rule, 24 of 36 against 17 of 36, p = 0.071. [E30](../experiments/E30-chassis/README.md), exploratory: 18 of 18 with the chassis against 9 of 18 from scratch, all by dates that do not exist. [E32](../experiments/E32-rough-treatment/README.md), exploratory: nothing beyond that |

On 2026-12-30 [E86](../experiments/E86-three-ways-to-one-application/README.md) put T28 next to a third way on one large application with screens, exploratory, with a rule of the assistant's: asking for it whole gives 39 of 100, the line 88, and one agent with the order, the pieces and the gate, without stations, 75 and 78. It is not a verdict for T28, whose criterion was never set; it says that when the thesis is set, the comparison has to include that third way, because most of the distance is not of the stations.

On 2026-12-31 [E87](../experiments/E87-the-table-inside-the-kit/README.md) repeated it on a business that nothing here had seen, with a list that is half ordinary use: the kit 48 of 100, the table handed whole 50 and 52, the same with a gate that does not let go 52 and 53, the table dealt out by a conductor 63 with six serious things of its own. Exploratory, with a rule of the assistant's. It is not a verdict for T28 either. It adds that a version's own proofs cannot be the criterion: they went from 19 to 56 in one version while two examiners saw one and two looks more. The same day [E88](../experiments/E88-who-proves-is-not-who-builds/README.md) put a judge that cannot see the code in the place of the builder's proofs: 63 and 62 against 45 and 43 for the kit, the same as with proofs, in a third of the time; no gate tried so far moves the line past 63 on that business. [E89](../experiments/E89-the-whole-table-once/README.md) built the whole table once, with a judge that only tells and with nobody trying: 60 and 57, and 67 and 67, against 65 and 65 for the judged version examined again; the 35 things more turned one look, and fifteen looks are no in every built version. [E90](../experiments/E90-a-round-with-the-client/README.md) added one round with a client, a stronger model that uses the application from the order and says what is missing: 82 and 82 against 63 and 60 for the same build before it, with no look lost; exploratory, one application, and the client is a model and not a person. [E91](../experiments/E91-a-second-round/README.md): a second round with the same client gave no look (82 and 80). [E93](../experiments/E93-an-inspector-who-reads-the-order/README.md): from the same start, a round with an inspector who reads the order against the screens gave 85 and 88. On 2027-01-01 [E92](../experiments/E92-the-form-on-another-application/README.md) built the same form from nothing on an application of another kind, with a new list and new examiners: kit 40 and 42, heaps 65 and 65, a round with a client 75 and 73, a round with a reader of the order 93 and 92, no look lost; exploratory, one build, ninety not decided on the score as written and met once 12 looks lost to a fault of the setup were tried, and two serious things of money that nobody named in the last version. It is not a verdict for T28. [E94](../experiments/E94-an-inspector-who-follows-the-money/README.md): on that last version an inspector who follows the money took a list of money written from the order alone from 63 to 90 of 100 and put right none of the serious things already known. [E95](../experiments/E95-the-line-keeps-its-word/README.md): the plain conductor had never given again what a builder wrote down as left (18 of 79 things in E92); corrected, it built eight of nine for nine cents, and two more examiners then found 10 distinct serious things in that version. Both exploratory, one application. [E96](../experiments/E96-a-ledger-and-who-may-in-the-kit/README.md): the first application built twice from nothing, with and without a ledger and a piece for who may in the kit; a new list of money 33 and 23 of 100 without and 50 and 40 with, +16.7 with both examiners for the same dollars, the builders keeping a second book beside the ledger and never calling the other piece. It is the nearest thing to T14 inside the line, for one matter, and it is not a verdict for T14: exploratory, one build of each arm.

T28 differs from T14 in what it adds. T14 compares assembling with writing from scratch. T28 claims two more things: a gauge after every station, and a line that sets a failed piece aside and goes on. Whether they stay two theses is open, see [E13](../experiments/E13-full-line/README.md#6-limits).

## RQ3 Elicitation

Do the questions a piece carries recover the rules a client did not say?

| # | Thesis | Primary comparison | Criterion | Status | Experiment |
| --- | --- | --- | --- | --- | --- |
| T5 | It works with vague prompts | A new arm with the task written as a client would say it | To be fixed before designing the arm. **Not set** | `superseded` by T17 (2026-11-16) | None |
| T17 | The piece's questions recover the rules the client did not say | With the piece's questions against without them. The task is written as a client would say it, and a simulated client answers only what it is asked | With questions, at least twice as many omitted rules are recovered and there are more correct runs. **Proposed**. Exploratory (2026-12-24, plain questions, not those of a piece): 76 of 144 omitted rules met against 48, 1.6 times, and no correct service in either arm. Exploratory (2026-12-24, 20 questions chosen among 60): 114 of 188 against 39, 2.9 times, and again no correct service | `proposed` | [E06](../experiments/E06-piece-questions/README.md), [E23](../experiments/E23-what-to-ask/README.md) |

## RQ4 Composition

Do pieces that pass on their own still pass when combined?

| # | Thesis | Primary comparison | Criterion | Status | Experiment |
| --- | --- | --- | --- | --- | --- |
| T19 | Pieces that pass separately pass together | A live-sales mix (payment, tenants, and stock reservation during the live session), judged by a hidden suite of the combination written by an independent agent | To be fixed before designing the test. **Not set** | `proposed` | [E08](../experiments/E08-composition/README.md) |

## RQ5 Stack

Does the result depend on the stack, and does a purpose-built stack add anything?

| # | Thesis | Primary comparison | Criterion | Status | Experiment |
| --- | --- | --- | --- | --- | --- |
| T4 | It works in any stack, including legacy | The full matrix with Spring Boot and Laravel | T1 is also met in Spring Boot and Laravel. **Fixed** | `superseded` by T20. It never ran on Spring Boot or Laravel | [E01](../experiments/E01-pilot-full-task/README.md) |
| T20 | The line's advantage does not depend on the stack | `line` against `workshop`, read per stack | The difference has the same sign in every stack tested, at least two. **Proposed** | `proposed` | [E05](../experiments/E05-line-vs-workshop/README.md) |
| T21 | A purpose-built stack adds something beyond the line | `line` in the candidate stack (Go plus PostgreSQL) against `line` in the best existing stack | **Not set**. Runs only if T14 is supported | `proposed` | Not assigned |

## RQ6 Model scale

Does the result hold as models get stronger?

| # | Thesis | Primary comparison | Criterion | Status | Experiment |
| --- | --- | --- | --- | --- | --- |
| T6 | It also helps with large models | The same experiment with a cloud model | To be fixed before running it. **Not set** | `proposed` | Not assigned |
| T10 | The advantage holds with a bigger model | T9 repeated with a 14B model | T9 is also met with the 14B. **Proposed, never fixed** | `discarded` | [E02](../experiments/E02-no-model-controls/README.md) |
| T25 | With a more capable model, the gauge in view raises correct runs and the loop repairs wrong answers | The design of E04 (same arms, slots, stacks and hidden suites) run with a more capable model. `kit-tests` against `kit-bare` on correct runs, and the share of runs with more than one attempt whose result changes after the first attempt | **Fixed on 2026-11-29 by the tag `prereg/E14`. Proposed by the assistant and confirmed by the owner the same day.** Thesis stated by the owner on 2026-11-22. The assistant proposed on 2026-11-29, in E14, the same test and d* = 30 points as T11 on correct runs; the loop is secondary with no verdict | `refuted` on 2026-11-30, for Qwen3.5 9B: 37 of 50 correct runs in each arm, a difference of 0.0 points with an upper limit of +17.7, below d* = 30. The loop changed the judge result in 5 of 15 runs with more than one attempt (secondary, no verdict) | [E14](../experiments/E14-engine/README.md) |

T25 differs from T6. T6 asks whether the piece helps with a large model. T25 asks whether the two things that failed in E04 with the 7B (the gauge in view raising correct runs, and the loop repairing wrong answers) change with a newer one. T25 is the first of [the three theses of 2026-11-22](#the-three-theses-of-2026-11-22). The owner approved the experiment on 2026-11-29: the design of E04 with only the model changed, candidate Qwen3.5 9B in 4 bits on a local GPU, 100 runs. It runs after a load check and an exploratory campaign of 20 runs, and the tag `prereg/E14` comes only after the owner confirms the criteria. It runs on the frozen instrument of E04, so it must run before any new arm lands.

## RQ7 Layers beyond backend

Does the gauge work outside the backend?

| # | Thesis | Primary comparison | Criterion | Status | Experiment |
| --- | --- | --- | --- | --- | --- |
| T7 | The gauge works in the frontend | A UI piece with end-to-end tests | To be fixed before writing the piece. **Not set** | `proposed` | Not assigned |

## RQ8 Reach

How should the pieces and what the line has learned reach the agent?

| # | Thesis | Primary comparison | Criterion | Status | Experiment |
| --- | --- | --- | --- | --- | --- |
| T23 | The agent picks the right pieces from an index it can query, as often as from the whole catalog, with fewer tokens | `index` against `full`, with `similarity` as a third arm, at 10, 50 and 200 cards | **Not set.** Proposed by the assistant on 2026-11-21, after the owner's request of that day | `proposed` | [E09](../experiments/E09-finding-the-piece/README.md) |
| T24 | Lessons kept from earlier visible check failures raise correctness at the first attempt | `kit-tests` with the lessons of the slot against `kit-tests` | **Not set.** Proposed by the assistant on 2026-11-21, after the owner's request of that day | `proposed` | [E10](../experiments/E10-lessons-from-the-gauge/README.md) |
| T27 | A piece that carries its rules next to the gap and its delicate part already solved is filled correctly more often | `kit-params` against `kit-bare` on correct runs, at one call per run. E12 is a freedom ladder of four arms: `kit-bare`, `kit-rule`, `kit-frame`, `kit-params` | **Not set.** Stated by the owner on 2026-11-22 with what would refute it, see [the note on T25, T27 and T28](#the-three-theses-of-2026-11-22) | `proposed` | [E12](../experiments/E12-piece-knowledge/README.md) |

T27 differs from T24 in where the added text comes from. T24 gives the model lessons taken from earlier failures of the same slot. T27 gives it the rule of the slot, copied from the task by the author of the piece before any run, and then takes freedom away step by step: first only the body of the function, then only the values of its parameters. The owner approved the ladder on 2026-11-29. The arms, the parameters and the controls are proposals of the assistant. An earlier draft with a `kit-piece` arm and a helper as a separate ingredient no longer exists.

## Who set each criterion

A criterion that the owner has not confirmed stays `proposed` and cannot be preregistered.

| Theses | State of the criterion | Set by | When |
| --- | --- | --- | --- |
| T1 to T4 | Fixed before the pilot ran (tag `piloto-preregistro-2`) | The record does not name the author | 2026-11-09 |
| T5, T6, T7 | Never set. The rule was "fixed before designing each test" | Nobody | Not applicable |
| T8 to T10 | Proposed with Round 2 and never fixed | The record does not name the author | After the pilot of 2026-11-09. Discarded on 2026-11-11 |
| T11 to T13 | Proposed, then revised. Confirmed by the owner on 2026-11-21 and preregistered with the tag `prereg/E04` on 2026-11-21 | The assistant | 2026-11-11, revised 2026-11-18 |
| T14, T16, T17, T18, T19 | Proposed with the single-stack pivot. No owner confirmation is recorded | The record does not name the author | 2026-11-16 |
| T15 (revised), T20, T21 | Proposed. The owner has not confirmed them | The assistant | 2026-11-17 |
| T22 | Proposed after the E04 exploratory campaign. Confirmed by the owner on 2026-11-21 and preregistered with the tag `prereg/E04` on 2026-11-21 | The assistant | 2026-11-18 |
| T23, T24 | Never set. The theses were proposed by the assistant after the owner's request of the same day. The owner has not confirmed them | The assistant | 2026-11-21 |
| T25 | Fixed by the tag `prereg/E14` on 2026-11-29. The thesis was stated by the owner on 2026-11-22. The assistant proposed the criterion in [E14](../experiments/E14-engine/README.md) on 2026-11-29, the comparison and d* of T11, and the owner confirmed it the same day | The owner stated the thesis. The assistant proposed the criterion | 2026-11-22, criterion confirmed 2026-11-29 |
| T26 | Never set. The thesis was proposed by the assistant on 2026-11-22, at the owner's request of that day. The owner has not confirmed it | The assistant | 2026-11-22 |
| T27, T28 | Never set. The owner stated both theses in the article of 2026-11-22, each with what would refute it in words and no number. The primary comparisons in the tables are the assistant's translation of the owner's test into arms, written on 2026-11-29 and not confirmed. For T27 the translation was rewritten on 2026-11-29 after the owner approved the freedom ladder: `kit-params` against `kit-bare` | Nobody. The owner stated the theses | 2026-11-22, registered 2026-11-29 |

## Notes

### Why T1 to T3 are undecidable

The pilot ([E01](../experiments/E01-pilot-full-task/README.md)) was stopped on purpose at 18 of 27 runs because all 18 scored 0 of 21 in every arm. That is a floor effect. It says neither that the piece helps nor that it does not.

- **Scope:** one 7B model (Qwen2.5-Coder), Next.js and Django, the whole checkout task.
- **Confirmed again:** the exploratory run with the loop fixes ([E03](../experiments/E03-exploratory-loop-fixes/README.md)) also stayed at zero in all 16 runs, so `tests` against `bare` is still undecidable at full-task size.

### Why T4 and T5 were superseded

- **T4** was marked as replaced on 2026-11-16, when the product direction moved to a single stack. It never ran: the pilot covered only Next.js and Django. The stack question is now T20, which reads the sign of the line's advantage per stack.
- **T5** was replaced by T17 on 2026-11-16. T17 turns "vague prompts still work" into a comparison that can fail.

### Why T8 to T10 were discarded

Round 2 was discarded on 2026-11-11 without running. The no-model controls ([E02](../experiments/E02-no-model-controls/README.md)) showed that its criteria could not be read.

| # | Problem | What the controls showed |
| --- | --- | --- |
| T8 | It is met by construction, so it cannot fail | The criterion was 90%. The discount function the 7B wrote in the pilot (87 output tokens) already puts the installed reference at 95% of `hidden` and 92% of `hidden2`. Only 7 of the 21 tests of `hidden` depend on the slot |
| T9 | It has no denominator | No from-scratch arm passes a single test, so "tokens per passed test" divides by zero |
| T10 | Its criterion is T9 with a bigger model | It falls with T9. The 14B was never run: the available machine only loads the 7B |

What Round 2 left behind:

- **A limit that still applies.** The code a tool installs is the validated reference, so it is correct in part by construction. What such an arm measures is whether deterministic assembly plus slot filling gives a correct service, and at what cost.
- **The loop fixes** it proposed for every arm were made and are described in [E03](../experiments/E03-exploratory-loop-fixes/README.md).
- **The slot design** of [E04](../experiments/E04-slot-gauge/README.md) is the measurable version of the same idea: the tool assembles, the model fabricates the small part, the gauge judges.

### T11 was revised on 2026-11-18

The criterion proposed on 2026-11-11 for T11 was a difference of 20 points with 25 runs per arm. The sample-size table in [`method.md`](method.md#how-many-runs) says that cannot be detected.

| Runs per arm | Smallest difference that can be detected |
| --- | --- |
| 25 (one stack, as proposed) | About 39 points |
| 50 (both stacks pooled) | About 28 points |
| 62 to 97 | 20 points |

The method gives the example: 10 correct of 25 against 15 of 25 is a 20-point difference with a Fisher exact p of 0.26. The method also says a criterion that the planned runs cannot detect is not preregistered. The anchor of this note used to read "T11 must be revised before preregistering".

The assistant revised T11, T12 and T13 on 2026-11-18. The owner confirmed the revision on 2026-11-21, and E04 was preregistered with the tag `prereg/E04` on the same day. The exploratory campaign ran on 2026-11-18, and the confirmatory campaign ran on 2026-11-22 (see the next section).

| | Before (2026-11-11) | After (2026-11-18) |
| --- | --- | --- |
| T11 test | At least 20 points more correct runs, in each stack, over 25 runs per arm | `kit-tests` against `kit-bare`: exact conditional Cochran-Mantel-Haenszel test stratified by stack and slot, one-sided alpha 0.025, a positive observed difference in every stack for `supported` |
| T11 size | 20 points | d* = 30 points. `refuted` when the Newcombe upper limit is below d* |
| Runs | 5 per cell, 100 runs | Fixed at preregistration: 5 per cell in one look (100 runs), or 3 then 6 per cell in two looks (120 runs at most), from the plan table in [`../analysis/README.md`](../analysis/README.md) |
| T12 | At least half of the discount runs of `kit-tests` pass the gauge and fail the judge | Secondary. Clopper-Pearson interval of the false-confidence rate against 0.5; "not estimable" when no run passes the gauge |
| T13 | `kit-tests` spends fewer tokens per correct run than `kit-bare`, in each stack | Secondary. Ratio of tokens per correct run with its interval; `undecidable` when either arm has no correct run |
| Call budget | Not written | 6 calls. The arms stop at different points on purpose, and the record says so |

Why 30 points: in three of the five slots (`signature`, `webhook`, `ledger`) `kit-bare` gets no error signal and stops at its first attempt, so if the gauge matters the difference should be large. It is also the smallest difference that the plan table detects with about 100 runs, and the plan keeps the false-refutation rate at d* below 2.5%. A true difference below 30 points is expected to end `undecidable` or `supported`. The exploratory campaign of E04 ran on 2026-11-18. The owner confirmed the criteria on 2026-11-21, and E04 was preregistered with the tag `prereg/E04` on the same day. See [E04](../experiments/E04-slot-gauge/README.md).

The same check applies to T14. Its proposed criterion is also 20 points, and its runs per arm are not set yet.

### Verdicts of E04 (2026-11-22)

E04 ran its confirmatory campaign on 2026-11-22: 100 runs, 5 per cell, one look, against the criteria fixed by the tag `prereg/E04`. Every verdict holds for one model (Qwen2.5-Coder 7B), two stacks (Next.js and Django) and five slots. The record is [E04](../experiments/E04-slot-gauge/README.md).

| Thesis | Verdict | Numbers |
| --- | --- | --- |
| T11 | `refuted` | Correct runs: `kit-tests` 19 of 50, `kit-bare` 21 of 50. Difference -4.0 points, interval -23.1 to +15.5 points. The upper limit is below d* = 30 points. Exact one-sided p = 0.88 |
| T22 | `supported` | Right decisions: `kit-tests` 37 of 50, `kit-bare` 27 of 50. Difference +20.0 points, interval +0.3 to +37.6 points, exact one-sided p = 0.0018, +20 points in each stack |
| T12 | `undecidable` | Discount slot, `kit-tests`: 5 of the 10 runs that passed the gauge failed the judge. The 95% Clopper-Pearson interval, 18.7% to 81.3%, contains 0.5 |
| T13 | `undecidable` | Tokens per correct run: 32,660 for `kit-tests` and 15,883 for `kit-bare`. Ratio 2.06, limits 0.43 to 9.63, which contain 1 |

Two limits on the `supported` verdict of T22:

1. `supported` means the difference is above zero and d* is not excluded. The estimate is 20 points, below the 30 points named as d*.
2. The whole difference comes from one slot, `signature`: 10 of 10 right decisions against 0 of 10. In the other four slots together the count is 27 against 27.

### The three theses of 2026-11-22

After the E04 verdicts the owner stated three theses in the article of 2026-11-22 ([`articles/2026-11-22-primer-experimento.es.md`](articles/2026-11-22-primer-experimento.es.md)). The first was registered that day as T25. The other two were registered on 2026-11-29 as T27 and T28. The owner's words are translated here from the Spanish.

| Thesis | The owner's name for it | The data it comes from | The test | It falls if |
| --- | --- | --- | --- | --- |
| T25 | The engine | "The small AI did not improve with the tests (19 against 21) and did not fix one error in 24 retries" | "The same experiment, changing only the model" | "With the large model the same thing happens" |
| T27 | The piece carries the knowledge | "The rule of the signature was written in the task and in 70 attempts it did not use it. And in the discount Python got it right without meaning to: 9 of 10, against 0 of 10 in JavaScript with the same code" | "The same functions, with their rules next to the gap and the rounding already done" | "With all of that next to it, it still fails. Then the problem would be the engine" |
| T28 | The full line | "With the whole service, 0 of 34. With one gap, 40 of 100. And the compiler stopped 13 of the 100 runs without spending anything: not every machine has to be AI" | "Build the service station by station, with a gauge after each one, against asking for it whole" | "The line does not deliver more correct services, or the gauges let so much through that the error reaches the end" |

- **The condition of T28,** in the owner's words: "that it does not stop. If a station fails, the line sets that piece aside, goes on with the rest and says what it is waiting for, what is missing and what help it needs."
- **The order,** in the owner's words: "first the stations, then the line." T25 and T27 are about the stations and T28 about the line.
- **The data** behind each row is recorded in [E04, "Read after the verdicts"](../experiments/E04-slot-gauge/README.md#read-after-the-verdicts-recorded-on-2026-11-29). Those are readings made after the verdicts, so they are the source of the theses and not evidence for them.
- **What "falls if" is not.** Each one says in words what would count against the thesis. None has a number, a test or a number of runs, so none is a criterion yet.

### T15 was revised on 2026-11-17

T15 was never preregistered, so the method allows editing it. The assistant proposed the revision and the owner has not confirmed it.

| | Before (2026-11-16) | After (2026-11-17) |
| --- | --- | --- |
| Claim | The purpose-built stack adds something beyond the gauge | Assembly adds something beyond the gauge |
| Comparison | `line` in a Go stack against `workshop-gauge` in Django | `line` against `workshop-gauge` in the same stack |
| Why it changed | The two arms differed in the stack and in the treatment at once | One difference per comparison |
| If it is not met | The product is the verification layer on top of existing frameworks | See the [decision map](decisions.md#decision-map) |

The question about the purpose-built stack moved to T21. T14 and T16 were drafted on 2026-11-16 with `workshop` in Django and `line` in a Go stack, on a variant of the checkout task with rules the piece does not carry, run by a real agent. Since 2026-11-17 all three arms sit in the same stack. The design is in [E05](../experiments/E05-line-vs-workshop/README.md).

### Secondary comparisons

Secondary comparisons are described and never get a verdict.

| Thesis | Secondary comparison |
| --- | --- |
| T1 | `of-spec` against `docs` |
| Not tied to one thesis (listed with T14 to T19 on 2026-11-16) | A copied piece against a sealed piece, measured by the tokens the agent spends reading the piece |
| T18 | How many runs pass every visible example and fail the hidden suite |

### Evidence that is not a verdict

- **The gauge caught a subtle error.** In the no-model controls, the two hidden suites, written separately, both flag ordinary rounding where the rule asks for half-to-even (tests H07, X09 and X10). It is the first data point in favour of the idea. See [E02](../experiments/E02-no-model-controls/README.md).
- **What the model wrote in E04.** The rule of the signature header was in the prompt and none of 70 answers used it, and the discount was correct only where the default rounding of the language matches the rule. These are readings made after the verdicts. See [E04](../experiments/E04-slot-gauge/README.md#read-after-the-verdicts-recorded-on-2026-11-29).
- **Why the 60 wrong runs of E04 were wrong.** Read on 2026-11-29 from the first answer of each run: 47 build and leave out a rule that the task states, and 13 do not fit the piece and are stopped by the build. None computes a hard operation wrong. And 16 of the 40 correct runs leave out a rule too, and are correct because the default of the stack or the installed code covers for them. See [E04](../experiments/E04-slot-gauge/README.md#what-the-model-wrote-slot-by-slot-read-on-2026-11-29).
- **The 7B cannot do the whole task.** 34 runs between the pilot and the exploratory run, about 1.83 million tokens, 0 hidden tests passed. See [E01](../experiments/E01-pilot-full-task/README.md) and [E03](../experiments/E03-exploratory-loop-fixes/README.md).

### Claims named but not numbered

These appear in the earlier record as future work. They get a number when someone designs their test.

| Claim | Where it came from |
| --- | --- |
| The tool can install pieces in real projects that differ from the bench skeleton | Round 2: "the real risk moves to the tool" |
| There is a model size from which writing from scratch starts to pass tests | Round 2 proposed a ladder of 7B and 14B models. It belongs to RQ6 |
