# Documentation

Start with [`vision.md`](vision.md) for the idea and [`method.md`](method.md) for the rules. OpenFabric is a research project: every claim is a numbered thesis, every thesis is tested by an experiment, and nothing of the product is built yet.

## Reading order

| # | Document | Read it to learn |
| --- | --- | --- |
| 1 | [`vision.md`](vision.md) | What OpenFabric claims and why: the workshop-to-factory story, the production line, the catalog and the three promises |
| | [`factory.md`](factory.md) | The factory in detail, proposed on 2026-12-24: machines, operators, stations, what the industry teaches and what would prove it wrong |
| 2 | [`method.md`](method.md) | How a claim becomes a verdict: vocabulary, statuses, controls, preregistration and verdict rules |
| 3 | [`theses.md`](theses.md) | The registry: every thesis, its criterion, its status and its experiment |
| 4 | [`roadmap.md`](roadmap.md) | What runs now, next and later, and the gates between them |
| 5 | [`decisions.md`](decisions.md) | What the owner decided, what is only recommended, what is open, and which verdicts justify building what |
| 6 | [`product.md`](product.md) | The product approaches, written so each can be tested and stopped, the rungs they climb and the order |
| 7 | [`architecture.md`](architecture.md) | How the instrument is built and how a stack enters it |
| 8 | [`model.md`](model.md) | The mathematical model of the claim |

## Find something fast

| Question | Go to |
| --- | --- |
| What is the status of thesis T<n>? | [`theses.md`](theses.md) |
| What happened in an experiment? | [`../experiments/`](../experiments/) |
| What do we do next? | [`roadmap.md`](roadmap.md#now) |
| Was this decided, or only recommended? | [`decisions.md`](decisions.md) |
| What would make us build something? | [`decisions.md`](decisions.md#decision-map) |
| Which product approach are we testing, and what comes next? | [`product.md`](product.md) |
| What does the market look like? | [`../research/README.md`](../research/README.md) |
| How do I run a campaign and its analysis alone? | [`runbook.md`](runbook.md) |
| How do I run the bench? | [`../bench/README.md`](../bench/README.md) |
| What does a word mean? | [`method.md`](method.md#vocabulary) |

## The five folders

| Folder | What it holds |
| --- | --- |
| `docs/` | The idea, the method, [the mathematical model of the claim](model.md), the registry, the roadmap and the decisions |
| [`../experiments/`](../experiments/) | One folder per experiment, with its record and the data behind every number. Records follow [`../experiments/TEMPLATE.md`](../experiments/TEMPLATE.md) |
| [`../research/`](../research/README.md) | Market and research evidence. The competitor report of 2026-11 is [`../research/2026-11-competitors/report.es.md`](../research/2026-11-competitors/report.es.md), in Spanish |
| [`../bench/`](../bench/README.md) | The instrument: task, arms, stacks, suites and the loop |
| `../analysis/` | A statistics library with tests, being finished. It sits outside `bench/` so that changing the analysis never changes the frozen harness hash |

## Experiments

| Experiment | Date | Theses | State |
| --- | --- | --- | --- |
| [E01 pilot, full task](../experiments/E01-pilot-full-task/README.md) | 2026-11-09 | T1 to T4 | Ran. Stopped at 18 of 27 runs. T1 to T3 undecidable |
| [E02 no-model controls](../experiments/E02-no-model-controls/README.md) | 2026-11-10 and 11 | T8 to T10 | Ran without a model. The three theses were discarded |
| [E03 exploratory run with loop fixes](../experiments/E03-exploratory-loop-fixes/README.md) | 2026-11-11 (UTC) | None, exploratory | Ran. Floor again |
| [E04 slot gauge](../experiments/E04-slot-gauge/README.md) | 2026-11-21 and 22 | T11 to T13, T22 | Ran, 100 runs. T11 refuted, T22 supported, T12 and T13 undecidable. The T22 difference is 20 points, below the 30 named as d*, and all of it comes from one slot |
| [E05 line against workshop](../experiments/E05-line-vs-workshop/README.md) | Not run | T14, T15, T16, T20 | Proposed. Parked on 2026-11-29 |
| [E06 piece questions](../experiments/E06-piece-questions/README.md) | Exploratory, 2026-12-24 | T17 | Reported, inconclusive: 19.4 points more omitted rules met, 20 asked for |
| [E23 what to ask](../experiments/E23-what-to-ask/README.md) | Exploratory, 2026-12-24 | T17 | Reported: 61% of the omitted rules met with 20 chosen questions, 46% with the first 20, 21% without asking. No whole exam passed |
| [E24 what nobody asks](../experiments/E24-what-nobody-asks/README.md) | Exploratory, 2026-12-24 | T17 | Reported, in between: on new businesses 60 lines reach 60% of the omitted rules and 20 questions 41%; 65% was asked for |
| [E25 late rules](../experiments/E25-late-rules/README.md) | Exploratory | None | Reported: rules told after the build cost 3 to 4 cents and break almost nothing. How the client finds them is not measured |
| [E26 one by one](../experiments/E26-one-by-one/README.md) | Exploratory, stage 1 | None | The same rules in many small changes, each by an agent that does not remember: 3 of 8 services lose something |
| [E27 the text that got old](../experiments/E27-old-text/README.md) | Exploratory | None | With the old brief beside, 5 of 96 sessions took out rules that it does not have. Without it or with an up-to-date text, 0 of 192. By its rule the danger is real and no remedy is proved (p = 0.063) |
| [E28 the same tests with Sonnet](../experiments/E28-larger-model/README.md) | Exploratory | None | Sonnet meets 27% of the rules that the brief leaves out (Haiku, 21%) and all that it is told. With everything told, 12 of 12 correct, with or without parts |
| [E29 idea to application](../experiments/E29-idea-to-application/README.md) | Exploratory, in stages | T33, T28 | On paper, 93% of the rules of six unseen businesses fit in 24 mechanisms. Whole flows do not run out. The engine exists: from order sheets and with no code, four of the five businesses it was made with pass their whole exam, and the fifth 53 of 54 tests. **On six unseen businesses it loses: 0 of 18 services whole against 10 of 18 from scratch, at 3.3 times the cost** |
| [E30 the chassis](../experiments/E30-chassis/README.md) | Reported 2026-12-25 | None | Seal what is the same in every business and let the agent write the rest: 18 of 18 services pass both exams whole, against 9 from scratch and 11 with a page of the same advice and no code, at 1.24 times the cost. The gain is one kind of mistake, dates that do not exist |
| [E31 first version asks](../experiments/E31-first-version-asks/README.md) | Exploratory | None | Of what twenty questions left out, twenty more bring back 38%, using the first version 68%, and a page about it 97%. **But the same client, reading only what it had said, brings back 96%**: a client who remembers everything has to be asked twice, and the page earns nothing by itself. It is silent on 41 of the 74 rules. A person who forgets is the test that counts |
| [E32 rough treatment](../experiments/E32-rough-treatment/README.md) | Exploratory | None | The 54 services of E30 under what happens to a service in use. **Nearly all pass nearly everything: 268 of 270 checks from scratch, 270 of 270 with the chassis.** So the chassis is not shown to protect from more than a bad date. An audit found the exam blind to some faults, and confirmed one of the library: the answers it keeps can hold a person's key in clear, in the 18 services of the chassis against 2 of the other 36 |
| [E33 chassis or sentence](../experiments/E33-chassis-or-sentence/README.md) | Exploratory | T34 | The repaired chassis against one sentence about dates, on six businesses that nobody had used, with harder exams. **T34 `undecidable`:** 24 of 36 services whole against 17 of 36, p = 0.07, at 2.4 times the cost. The agents make few mistakes of their own on the chassis, 5 against 33, and its guide adds 14. The mistake with dates of E30 did not appear at all |
| [E34 first whole line](../experiments/E34-first-whole-line/README.md) | Exploratory, stages 0 and 1 reported | None | From an idea to an application that opens in a browser. **Stage 0:** one session of Haiku puts screens on two finished servers for about 30 cents each, and a user who does not know the business does 8 of 8 tasks in both. Clear and plain. **Stage 1, from an idea of 110 words:** four applications for about a dollar each; their servers pass 81, 76, 46 and 7% of the rules, and 90% was asked |
| [E35 inspector of the interview](../experiments/E35-interview-inspector/README.md) | Exploratory, reported | None | Does somebody who reads the talk and says what is still open make the order complete? **It cannot be decided:** the simulated client left its part in at least four talks (corrected on 2026-12-26) |
| [E37 say what is free](../experiments/E37-say-what-is-free/README.md) | Exploratory, reported | None | With the client repaired and four other businesses, the plain interview takes 73% of the decisions of the business to the order. An inspector 78%, saying what will be free 68%: **none reaches the 10 points asked.** How the software has to behave hardly ever arrives, 7% |
| [E36 correct instead of remember](../experiments/E36-correct-instead-of-remember/README.md) | Exploratory, reported | None | The workshop writes how everything will work and the client corrects it. **Hardly helps:** 43% of the rules against 39% |
| [E38 house standard](../experiments/E38-house-standard/README.md) | Exploratory, reported | None | A standard of the workshop on how software behaves does not help the builder: 68.3% with it and 68.8% without. Told everything, the same builder passes 341 of 344 |
| [E39 show it to the client](../experiments/E39-show-it-to-the-client/README.md) | Exploratory, reported: not taken, two of eight servers fell | None | Does the client see in the finished software what nobody asked them? |
| [E40 the line against one session](../experiments/E40-line-against-one-session/README.md) | Exploratory, reported: the parts go (62% and 58% against 63% and 60%), the interview stays (28 and 17 points over the idea) | None | Two large applications made by the whole line, against one session of the same model with the same order and with the bare idea |
| [E41 interview by parts](../experiments/E41-interview-by-parts/README.md) | Exploratory, reported | None | The interview goes part by part. In three large businesses what arrives whole goes from 43% to 71%, with 38 to 50 rounds and more than the 50 cents of the rule. **Not taken** |
| [E42 sum up early](../experiments/E42-sum-up-early/README.md) | Exploratory, reported, **taken**: the same quality for 36% of the cost | None | Does a session that sums itself up at 100,000 tokens build the same for less? |
| [E43 short interview by parts](../experiments/E43-short-interview-by-parts/README.md) | Exploratory, reported | None | In 8 rounds and 8 cents, 55% arrives whole: 42% of what the long one gains, and the rule asked for 60%. **Not taken** |
| [E44 one more round](../experiments/E44-one-more-round/README.md) | Exploratory, reported | None | A second round for each part brings nothing: 54.0% against 54.8%, and more against the client. **Not taken** |
| [E45 finished interface](../experiments/E45-finished-interface/README.md) | Exploratory, reported: taken, 21 of 24 blind answers | None | Finished pieces for the screens against a session of design that only receives advice |
| [E46 break and repair](../experiments/E46-break-and-repair/README.md) | Exploratory, reported | None | One session breaks the server of a real order and another repairs what it found: from 73 to 77 of 92, nothing lost, and the rule asked for 78. **Not taken** |
| [E47 simple screens](../experiments/E47-simple-screens/README.md) | Exploratory, reported: not taken, a tie | None | Simpler pieces, a guide of words and an inspector of screens, against the first pieces |
| [E48 what people saw](../experiments/E48-what-people-saw/README.md) | Exploratory, reported: taken, 10 of 10 points and 75% of the pairs | None | A session that puts right what people saw on the screens |
| [E49 one builder](../experiments/E49-one-builder/README.md) | Exploratory, reported: 118 of 123 when the order says everything; the inspection goes | None | A long interview, one builder and an inspection, in place of a line in parts |
| [E50 an agent that talks](../experiments/E50-agent-that-talks/README.md) | Exploratory, reported, not taken | None | The rules in the server and not in the prompt: 19 of 22 against 21 |
| [E51 the agent under pressure](../experiments/E51-agent-under-pressure/README.md) | Exploratory, reported: they do not, and they go | None | Whether its safeguards stop anything with people who press and deceive |
| [E52 show it built](../experiments/E52-show-it-built/README.md) | Exploratory, reported, **taken**: 67 to 96 of 123 | None | The client sees what was built, part by part, and corrects it |
| [E53 from the idea](../experiments/E53-from-the-idea/README.md) | Exploratory, reported: 101 of 123 without an interview; no second round | None | The same from the bare idea without an interview, and a second round |
| [E54 two sentences](../experiments/E54-two-sentences/README.md) | Exploratory, reported: it does not hold, 65 of 123 | None | The same with a client who answers in two sentences |
| [E55 calls that hold](../experiments/E55-calls-that-hold/README.md) | Exploratory, reported: 8 to 61 without help, missed by one | None | A machine that finds the calls that a correction broke |
| [E56 mark what is wrong](../experiments/E56-mark-what-is-wrong/README.md) | Exploratory, reported: 72 of 123, not enough alone | None | The client marks the sentences that are wrong |
| [E57 calls that hold, again](../experiments/E57-calls-that-hold-again/README.md) | Exploratory, reported: rule not met in both; what was broken came back whole | None | The machine of the calls in two more applications |
| [E58 talk and mark](../experiments/E58-talk-and-mark/README.md) | Exploratory, reported: 87 of 123, missed by two | None | A talk of 8 rounds before, and marks after |
| [E59 calls, other businesses](../experiments/E59-calls-other-businesses/README.md) | Exploratory, reported: not taken, it gives back accidents and not wishes | None | The machine of the calls in four other businesses |
| [E60 tell the consequences](../experiments/E60-tell-the-consequences/README.md) | Exploratory, reported: no, they confirm everything | None | The client is told what their correction stops, and chooses |
| [E61 tell it in stories](../experiments/E61-tell-it-in-stories/README.md) | Exploratory, reported: no, what is not shown plainly is not corrected | None | The client is told stories of a week with their software |
| [E62 the door](../experiments/E62-the-door/README.md) | Exploratory, reported: not taken by one line, 79.3% against 62.2% | None | A piece that lets those of before through, with a note, when something new is required |
| [E63 go through the grid](../experiments/E63-go-through-the-grid/README.md) | Exploratory, reported: not taken, 77.7% to 83.7%, nearly all in one server | None | Every action by eight fixed ways of failing, and the client marks |
| [E64 the door, two kinds](../experiments/E64-the-door-two-kinds/README.md) | Exploratory, reported: not taken by one line, 73.3% | None | The door again, only for a datum or a step |
| [E65 new businesses](../experiments/E65-new-businesses/README.md) | Exploratory, reported: 73.2% against 40.8%, and not the 90% of the goal | None | The whole line on four businesses that it has not seen, against asking directly |
| [E66 what we decided](../experiments/E66-what-we-decided/README.md) | Exploratory, reported | None | The owner sees apart only what was decided without their asking |
| [E67 nine squares](../experiments/E67-nine-squares/README.md) | Exploratory, reported | None | The client is asked before building, action by action, what the order does not say |
| [E68 a client who does not invent](../experiments/E68-a-client-who-does-not-invent/README.md) | Exploratory, reported | None | The sheet of questions again, with a client who does not make up rules |
| [E69 ask first whom it binds](../experiments/E69-ask-first-whom-it-binds/README.md) | Exploratory, reported | None | The sheet asks first what stops most when it is guessed, and a piece does the writes one at a time |
| [E70 a stronger interviewer](../experiments/E70-a-stronger-interviewer/README.md) | Exploratory, reported | None | Sonnet talks with the client and Haiku does the rest |
| [E71 the line to its end](../experiments/E71-the-line-to-its-end/README.md) | Exploratory, reported | None | The client sees what was decided without asking them, and it is corrected |
| [E07 independent gauge](../experiments/E07-independent-gauge/README.md) | Not run | T18 | Proposed. Parked on 2026-11-29 |
| [E08 composition](../experiments/E08-composition/README.md) | Not run | T19 | Proposed. Parked on 2026-11-29 |
| [E09 finding the piece](../experiments/E09-finding-the-piece/README.md) | Not run | T23 | Proposed. Parked on 2026-11-29 |
| [E10 lessons from the gauge](../experiments/E10-lessons-from-the-gauge/README.md) | Not run | T24 | Proposed. Parked on 2026-11-29 |
| [E11 gauge coverage and replay](../experiments/E11-gauge-replay/README.md) | Stage 1 on 2026-11-30 | T26 (stage 2) | Two stages with no model. Stage 1, reported: which gauge catches each missing rule. The 4 basic checks caught 0 of the 54 mutants, the 12 public checks 16 and the hidden judge 45. Of the 47 wrong first answers of E04 that build, the 12 checks reject 21. Stage 2, proposed: replay of the E04 wrong answers against an independent gauge |
| [E12 the freedom ladder](../experiments/E12-piece-knowledge/README.md) | Not run | T27 | Proposed, designed on 2026-11-29. Four arms, from the whole file of one function to only the values of its parameters, 200 runs on the 7B |
| [E13 the full line](../experiments/E13-full-line/README.md) | Not run | T28 | Proposed, an outline. Parked on 2026-11-29 |
| [E14 the engine](../experiments/E14-engine/README.md) | 2026-11-29 and 30 | T25 | Ran, 100 runs. T25 refuted for Qwen3.5 9B: 37 of 50 correct runs with the tests in view and 37 of 50 without. The loop repaired 5 of 15 runs that tried again. Correct runs went from 40 of 100 in E04 to 74 of 100, described and not tested |
| [E18 the piece, the gauge, or both](../experiments/E18-cost-and-serious-defects/README.md) | 2026-12-22 and 23 | T15, T16, T29, T30 | Ran, 132 runs with Claude Code and Haiku. T15 and T29 refuted, T16 and T30 undecidable. With a gauge 62 of 66 correct, without it 13 of 66 |
| [E19 who writes the gauge](../experiments/E19-who-writes-the-gauge/README.md) | Running since 2026-12-23 | T31 | Exploratory. An agent writes only the rules, and a program makes the checks from them |

E05 to E10 and E13 are parked since 2026-11-29, by the owner's decision, until E12, E14 and E11 report. The order of work is in [`roadmap.md`](roadmap.md#now).

## History

[`context.md`](context.md) is the earlier single record, written in Spanish. The documents above carry its content. Experiment results moved to [`../experiments/`](../experiments/) and market evidence moved to [`../research/README.md`](../research/README.md).

The idea is also told for a first-time reader in the top-level [`README.md`](../README.md).
