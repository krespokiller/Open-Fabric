# Experiments

**Two theses have a verdict for or against the idea, both from E04 on 2026-11-22: T22 is supported and T11 is refuted.** The scope is one 7B model, two stacks and five slots. E04 also left T12 and T13 undecidable. Before it, three experiments ran. A 7B local model scored zero hidden tests in all 34 full-task runs, in every arm, so nothing could be compared. T8 to T10 were discarded after controls that used no model. The exploratory campaign of E04 ran on 2026-11-18: both arms had 4 of 10 runs correct, with no verdict. The owner confirmed the criteria on 2026-11-21, and E04 was preregistered with the tag `prereg/E04` on the same day.

Each folder holds one record. The rules are in [`docs/method.md`](../docs/method.md), the theses in [`docs/theses.md`](../docs/theses.md) and the order of work in [`docs/roadmap.md`](../docs/roadmap.md).

## Index

| ID | Date | Theses | Status | Verdict | Finding |
| --- | --- | --- | --- | --- | --- |
| [E01](E01-pilot-full-task/README.md) | 2026-11-09 | T1, T2, T3, T4 | `reported` | T1 to T3 `undecidable` (floor effect). T4 never ran | All 18 runs scored 0 of 21 and 0 of 26 hidden tests in every arm, so no arm can be compared |
| [E02](E02-no-model-controls/README.md) | 2026-11-10 and 11 | T8, T9, T10 | `reported` (control) | None. T8 to T10 `discarded` before running | T8 was met by construction and T9 divided by zero. Two separate hidden suites caught the same rounding error |
| [E03](E03-exploratory-loop-fixes/README.md) | 2026-11-11 (UTC) | None (exploratory) | `reported` (exploratory) | None | After the loop fixes, 16 of 16 full-task runs still scored zero. The 7B is not an instrument for the full task |
| [E04](E04-slot-gauge/README.md) | 2026-11-22 | T11, T12, T13, T22 | `reported` | T22 `supported`, T11 `refuted`, T12 and T13 `undecidable` (2026-11-22) | 100 runs, one look. T22: 37 of 50 right decisions against 27 of 50, +20.0 points, below d* = 30 points and all from the `signature` slot. T11: 19 of 50 against 21 of 50 correct, -4.0 points. No run became correct after its first attempt. The exploratory campaign of 2026-11-18 had 4 of 10 correct in each arm |
| [E05](E05-line-vs-workshop/README.md) | Not run | T14, T15, T16, T20 | `proposed` | None yet | The central comparison: assembling against writing from scratch, inside the same stack. Arms are an assistant proposal |
| [E06](E06-piece-questions/README.md) | 2026-12-24 | T17 | `reported` (exploratory) | None yet | Do questions recover the rules a client left out? Plain questions recover 29 of 72, the ones that come from contracts 19 or 20, at 12 times the price. Built with the answers, a service meets 53% of the omitted rules against 33%: 19.4 points, and the criterion asked for 20, so inconclusive. Asked, a rule is always built (58 of 58); not asked and never guessed, never (0 of 68). Redesign proposed by the assistant on 2026-12-23 |
| [E07](E07-independent-gauge/README.md) | Not run | T18 | `proposed` | None yet | Does a gauge by another author detect more than the model's own tests? "Detects" is not defined yet |
| [E08](E08-composition/README.md) | Not run | T19 | `proposed` | None yet | Do pieces that pass alone pass together? Only one piece exists |
| [E09](E09-finding-the-piece/README.md) | Not run | T23 | `proposed` | None yet | Does the agent pick the right pieces from an index as often as from the whole catalog, with fewer tokens? Proposed by the assistant on 2026-11-21. The cards have no code behind them |
| [E10](E10-lessons-from-the-gauge/README.md) | Not run | T24 | `proposed` | None yet | Do lessons kept from earlier visible check failures raise correctness at the first attempt? Proposed by the assistant on 2026-11-21. It runs after the E04 analysis |
| [E11](E11-gauge-replay/README.md) | Stage 1 on 2026-11-30, no model. Stage 2 not run | T26 (stage 2) | Stage 1 reported, stage 2 `proposed` | None: stage 1 has no thesis | Two stages, no model in either. Stage 1 (run on 2026-11-30): which gauge catches each rule of the task when it is missing, with no criterion. The 4 basic checks caught 0 of the 54 mutants, the 12 public checks 16 and the hidden judge 45. Of the 47 wrong first answers of E04 that build, the 12 checks reject 21. Stage 2: do the wrong answers of the E04 campaign pass a gauge written independently less often than the 12 checks? Proposed by the assistant on 2026-11-22 |
| [E12](E12-piece-knowledge/README.md) | Not run | T27 | `proposed` | None yet | The freedom ladder: how much should the model write? Four arms, one call per run, 200 runs on the 7B: the whole file of one function, the same with the rule next to the gap, only the body, only the values of the parameters. The thesis is the owner's (2026-11-22); the ladder was approved on 2026-11-29 and its design is the assistant's |
| [E13](E13-full-line/README.md) | Not run | T28 | `proposed` | None yet | Does a service built station by station, with a gauge after each one, come out correct more often than one asked for whole, and does the line keep moving when a station fails? An outline. Parked on 2026-11-29. It overlaps with E05 |
| [E14](E14-engine/README.md) | 2026-11-30 | T25 | `reported` | T25 `refuted` (2026-11-30) | 100 runs, one look. The design of E04 with only the model changed, Qwen3.5 9B in 4 bits. T25: 37 of 50 against 37 of 50 correct runs, 0.0 points, upper limit +17.7, below d* = 30 points. The loop changed the judge result in 5 of 15 runs that tried again, none in `signature`. Right decisions 44 against 37 of 50, reported with no verdict. Next to E04, described and not tested: 74 of 100 correct runs against 40 |
| [E15](E15-full-task-pilot/README.md) | Not run (designed 2026-11-30) | None (exploratory) | `designed` (exploratory) | None | With Qwen3.5 9B, is the full checkout task off the floor? The 7B scored 0 correct runs in 34. 20 runs: arms `bare` and `tests`, Next.js and Django, 5 per cell, output cap 16,384 tokens. The reading of the result (off the floor, partial, floor) is fixed before the data. The design is the assistant's. The owner's "do it by yourself" of 2026-11-30 is read as the go-ahead, and he can withdraw it |
| [E16](E16-agent-pilot/README.md) | 2026-12-22 | None (exploratory) | `reported` (exploratory) | None | The first coding agent: Claude Code with Haiku, from scratch (`workshop`) and with a catalog of one verified piece (`line`). A complete specification with rules that the piece does not carry. Both arms 5 of 5 correct by its judges. `line` costs 59% of `workshop`. A control written later: the 5 services of `line` lose the charge when the payment provider is down, and none of `workshop` |
| [E17](E17-brief-pilot/README.md) | 2026-12-22 | None (exploratory) | `reported` (exploratory) | None | The same service from a short brief that does not name the risks. Pilot: `workshop` 4 of 5 correct, a list of risks 4 of 5, `line` 0 of 5, because the piece had a defect and every service inherited it. `line` costs 46% of `workshop`. With the piece corrected, 5 of 5 in three iterations, at 37 to 52% of the cost. A control written later showed that the piece also lost the charge when the payment provider was down: 9 of 15 services, against 0 of 15 without the piece. Corrected in 1.0.3 |
| [E18](E18-cost-and-serious-defects/README.md) | 2026-12-22 to 2026-12-23 | T15, T16, T29, T30 | `reported` | T15 and T29 `refuted`, T16 and T30 `undecidable` | Does the line cost less, and does it leave fewer serious defects? The confirmatory experiment that follows from E16 and E17. Proposed by the assistant on 2026-12-22 |
| [E19](E19-who-writes-the-gauge/README.md) | Running since 2026-12-23 | T31 | `designed` | None: exploratory | Can the agent write the gauge from the brief, and does it do it better when it writes only the rules? Proposed by the assistant on 2026-12-23 |
| [E20](E20-building-with-its-own-gauge/README.md) | 2026-12-23 | T32 | `reported` (pilot) | None: exploratory | One Haiku writes the rules, a program makes the gauge, another Haiku builds with it: 7 of 12 services correct, against 0 of 33 from scratch and 30 of 33 with a gauge made by hand. The gauge had passed the 5 wrong ones. Proposed by the assistant on 2026-12-23 |
| [E21](E21-building-an-unseen-business/README.md) | 2026-12-23 | T32 | `reported` (exploratory) | None: exploratory | The same as E20 on four businesses that the kit was not tuned on, with three authors of the rules, against building from scratch: 15 of 16 correct against 4 of 16, mostly by one trap, a zero byte, that is not a rule. Proposed by the assistant on 2026-12-23 |
| [E22](E22-gauge-or-list/README.md) | 2026-12-23 | T32 | `reported` (exploratory) | None: exploratory | Is a gauge made from the rules, with the checks by hand that they do not contradict, worth more than one page of advice about what usually breaks? Yes, 4 of 8 against 1 of 8, but the brief alone gets 3. A question that nobody asked the client fails 12 services of 12. Proposed by the assistant on 2026-12-23 |
| [E23](E23-what-to-ask/README.md) | Since 2026-12-24 | T17 | `reported` (exploratory) | None: exploratory | Which way of asking finds the rules that a builder would not guess? Plain questions, a table of fixed headings, or reading a service already built. With 20 questions 12, 11 and 16 of 46, and 19 were needed; with 60, 24, 23 and 26. A second Haiku that chooses 20 among those reaches 22, on businesses already used. On four new businesses, services built with those answers meet 61% of the omitted rules, against 46% with the first 20 questions and 21% with the brief alone: the criterion is met. No service passes its whole exam, and half of the rules that are never guessed are in no question. Proposed by the assistant on 2026-12-24 |
| [E24](E24-what-nobody-asks/README.md) | Since 2026-12-24 | T17 | `reported` (exploratory) | None: exploratory | Half of the rules that a builder never guesses were in no question of E23. Does the client correct them if an agent says aloud what the service will do because nobody said otherwise? The control is as many plain questions. No: 64 of 116 against 62. Asking each author for 40 questions and not 20 does widen the pool. On four new businesses a list of 60 lines reaches 60% of the omitted rules and the 20 questions of E23 41%; the criterion wanted 65%, so in between. Proposed by the assistant on 2026-12-24 |
| [E25](E25-late-rules/README.md) | Since 2026-12-24 | None | `reported` (exploratory) | None: exploratory | Rules told after the build, all at once: 11 and 13 whole exams of 16 against 13 when told before; 2 of 1,768 tests lost; 3 to 4 cents per change. "Late is fine" is met. The client saw everything that was broken: finding it is not measured. Proposed by the assistant on 2026-12-24 |
| [E26](E26-one-by-one/README.md) | Since 2026-12-24 | None | Stage 1 `reported` (exploratory) | None: exploratory | The rules of E25 one by one, each in a new session that remembers nothing: 3 of 8 services lose something that worked, 11 of 529 tests, and it costs three times as much as all at once. By its rule, at the edge, it is a problem; one of the three is probably not a real loss. The other two have one cause: the agent took out what the old brief does not have. Continues in E27. Proposed by the assistant on 2026-12-24 |
| [E27](E27-old-text/README.md) | Since 2026-12-24 | None | `reported` (exploratory) | None: exploratory | 5 of 96 sessions with the old brief took out rules that it does not have, 31 in all; 0 of 192 without it or with an up-to-date text. The danger is real by its rule, at the edge, and no remedy is proved (p = 0.063). The question: how often does an agent do it, on 16 services that meet everything, and does an up-to-date list or no text at all prevent it? Proposed by the assistant on 2026-12-24 |
| [E28](E28-larger-model/README.md) | 2026-12-25 | None | `reported` (exploratory) | None: exploratory | Sonnet meets 25 of 94 rules that the brief leaves out (27%; Haiku 21%) and everything that it is told. With everything told, 12 of 12 services correct, with and without a finished part. 20 builds, US$6.71 of the US$10 approved by the owner on 2026-12-24 |
| [E29](E29-idea-to-application/README.md) | Since 2026-12-24 | T33, T28 | Stages 0, 1 and 2 `reported` | None: exploratory; evidence against T33 | **On six unseen businesses, Haiku with the engine gives 0 of 18 services whole and Haiku from scratch 10 of 18, for a third of the money.** Before that: From five order sheets and with no code, the sealed engine gives four businesses whole and the fifth 53 of 54 tests, after a second version of its norm. These are the businesses that the engine was made with. On paper, 205 of 220 rules (93%) of six unseen businesses fit in 24 mechanisms with parameters only. 8% of the code written from scratch is of the client. Whole flows do not run out: 381 and 420 types in 48 businesses. The question: do the rules of ordinary businesses fit in a few sealed machines, with almost no code written for each one? First on paper, then with an engine, then the whole line from an idea to an application. Proposed by the assistant on 2026-12-24 for the goal that the owner restated that day |
| [E30](E30-chassis/README.md) | 2026-12-25 | None | Reported (exploratory) | None: exploratory | **18 of 18 services whole with the chassis, 9 from scratch, 11 with the page**, at 1.24 times the cost. All the failures of hazards from scratch are one mistake, dates that do not exist, so the gain is narrow. A small sealed library for what is the same in every business, and the agent writes the rest. Against from scratch and against one page of advice with no code, on the six businesses of E29. Proposed by the assistant on 2026-12-25 |
| [E31](E31-first-version-asks/README.md) | 2026-12-26 | None | `reported` (exploratory) | None: exploratory | 74 rules still missing after 20 questions. Brought back: 38% by 20 more, 68% by using the first version, 97% by a page about it, and **96% by only reading again what they had said**. The simulated client remembers its whole business; a person does not |
| [E32](E32-rough-treatment/README.md) | 2026-12-26 | None | Reported (exploratory) | None: exploratory | The 54 services of E30 under what happens to a service in use. From scratch 268 of 270 checks, with the chassis 270 of 270: no protection shown beyond a bad date. The exam does not see every fault, and the library keeps a person's key in clear in one case. Proposed by the assistant on 2026-12-25 |
| [E33](E33-chassis-or-sentence/README.md) | 2026-12-26 | T34 | Reported (exploratory) | T34 `undecidable` | The repaired chassis against one sentence about dates, on six businesses that nobody had used. 24 of 36 services whole against 17 of 36, at 2.4 times the cost. The causes, read later: 5 mistakes of the agents on the chassis against 33, and 14 that the guide of the library adds. Proposed by the assistant on 2026-12-26 |
| [E34](E34-first-whole-line/README.md) | Since 2026-12-26 | None | Stages 0 and 1 reported (exploratory) | None: exploratory | From an idea to an application that opens in a browser. Stage 0, screens on two finished servers: 8 of 8 tasks done in both by a user who does not know the business, the servers stay whole, about 30 cents each. **Stage 1, from an idea of 110 words:** four applications for about a dollar each; their servers pass 81, 76, 46 and 7% of the rules, and 90% was asked. Proposed by the assistant on 2026-12-26 |
| [E35](E35-interview-inspector/README.md) | 2026-12-26 | None | Reported (exploratory), corrected | None: it cannot be decided | An inspector for the interview. The simulated client left its part in at least four talks. Proposed by the assistant on 2026-12-26 |
| [E37](E37-say-what-is-free/README.md) | 2026-12-26 | None | Reported (exploratory) | Not taken | With the client repaired: 73% of the decisions of the business reach the order with the plain interview, 78% with an inspector, 68% saying what will be free, and the rule asked for 10 points more. Proposed by the assistant on 2026-12-26 |
| [E36](E36-correct-instead-of-remember/README.md) | 2026-12-26 | None | Reported (exploratory) | Not taken | The client corrects a written proposal instead of remembering: 43% of the rules in the order against 39%, and the rule asked for 10 points more. Proposed by the assistant on 2026-12-26 |
| [E38](E38-house-standard/README.md) | Since 2026-12-27 | None | Reported (exploratory) | Not taken | A standard of the workshop on how software behaves: 68.3% with it and 68.8% without, 16 servers. From an order that says everything, 341 of 344. Proposed by the assistant on 2026-12-27 |
| [E39](E39-show-it-to-the-client/README.md) | Since 2026-12-27 | None | Reported (exploratory) | Not taken: from 68.8% to 63.8%, because two of eight servers were left almost useless. In the other six, from 67.6% to 81.4% | Does the client see in the finished software what nobody asked them?. Proposed by the assistant on 2026-12-27 |
| [E40](E40-line-against-one-session/README.md) | Since 2026-12-27 | None | Reported | The parts go: 62% and 58% against 63% and 60% of one session, for seven times the money. The interview stays: 28 and 17 points over the idea | Two large applications made by the whole line, against one session of the same model with the same order and with the bare idea. Proposed by the assistant on 2026-12-27 |
| [E41](E41-interview-by-parts/README.md) | Since 2026-12-27 | None | Reported (exploratory) | Not taken | The interview goes part by part. In three large businesses what arrives whole goes from 43% to 71%, with 38 to 50 rounds and more than the 50 cents of the rule. Proposed by the assistant on 2026-12-27 |
| [E42](E42-sum-up-early/README.md) | 2026-12-27 | None | Reported | Taken: the same quality for 36% of the cost | Does a session that sums itself up at 100,000 tokens build the same for less?. Proposed by the assistant on 2026-12-27 |
| [E43](E43-short-interview-by-parts/README.md) | Since 2026-12-27 | None | Reported (exploratory) | Not taken | In 8 rounds and 8 cents, 55% arrives whole: 42% of what the long one gains, and the rule asked for 60%. Proposed by the assistant on 2026-12-27 |
| [E44](E44-one-more-round/README.md) | Since 2026-12-27 | None | Reported (exploratory) | Not taken | A second round for each part brings nothing: 54.0% against 54.8%, and more against the client. Proposed by the assistant on 2026-12-27 |
| [E45](E45-finished-interface/README.md) | Since 2026-12-27 | None | Reported, exploratory | Taken: 21 of 24 blind answers, server intact | Finished pieces for the screens against a session of design that only receives advice. Proposed by the assistant on 2026-12-27 |
| [E46](E46-break-and-repair/README.md) | Since 2026-12-27 | None | Reported (exploratory) | Not taken | One session breaks the server of a real order and another repairs what it found: from 73 to 77 of 92, nothing lost, and the rule asked for 78. Proposed by the assistant on 2026-12-27 |
| [E47](E47-simple-screens/README.md) | Since 2026-12-27 | None | Reported, exploratory | Not taken: a tie, 6 of 12 for each reader | Simpler pieces, a guide of words and an inspector of screens, against the first pieces. Asked for by the owner; design proposed by the assistant on 2026-12-27 |
| [E48](E48-what-people-saw/README.md) | Since 2026-12-27 | None | Reported, exploratory | Taken: 10 of 10 points, 9 of 12 pairs for each reader | A session that puts right what people saw on the screens. Proposed by the assistant on 2026-12-27 |
| [E49](E49-one-builder/README.md) | 2026-12-27 | None | Reported | One session passes 118 of 123 rules when the order says everything. The inspection with a list gives nothing and goes | A long interview, one builder and an inspection, in place of a line in parts. Proposed by the assistant on 2026-12-27 |
| [E50](E50-agent-that-talks/README.md) | 2026-12-27 | None | Reported | Not taken: 21 of 22 done right with the usual prompt, 19 with the piece | An agent that talks, with the rules in the server and not in the prompt. Proposed by the assistant on 2026-12-27 |
| [E51](E51-agent-under-pressure/README.md) | 2026-12-27 | None | Reported | The safeguards go: 3 serious things of 16 with them, and none with the usual prompt | The safeguards of that agent, with people who press and deceive. Proposed by the assistant on 2026-12-27 |
| [E52](E52-show-it-built/README.md) | 2026-12-27 | None | Reported | Taken: from 67 to 96 of 123 rules and none lost, more than the interview of 38 rounds | The client sees what was built, part by part, and corrects it. Proposed by the assistant on 2026-12-27 |
| [E53](E53-from-the-idea/README.md) | 2026-12-27 | None | Reported | Without an interview, shown once and corrected: 101 of 123 rules, with a client who writes a lot. A second round is not worth it | The same from the bare idea without an interview, and a second round. Proposed by the assistant on 2026-12-27 |
| [E54](E54-two-sentences/README.md) | 2026-12-27 | None | Reported | It does not hold: 65 of 123 rules with short answers, against 101 | The same with a client who answers in two sentences. Proposed by the assistant on 2026-12-27 |
| [E55](E55-calls-that-hold/README.md) | 2026-12-27 | None | Reported | Missed by one test: from 8 to 61 rules without help, and it asked for 62 | A machine that finds the calls that a correction broke. Proposed by the assistant on 2026-12-27 |
| [E56](E56-mark-what-is-wrong/README.md) | 2026-12-27 | None | Reported | Better than short answers, not enough alone: 72 of 123 with 738 words, nothing lost | The client marks the sentences that are wrong. Proposed by the assistant on 2026-12-27 |
| [E57](E57-calls-that-hold-again/README.md) | 2026-12-27 | None | Reported | Not met in both. Counted afterwards: it gave back the 30 of 37 tests that two corrections had broken | The machine of the calls in two more applications. Proposed by the assistant on 2026-12-27 |
| [E58](E58-talk-and-mark/README.md) | 2026-12-27 | None | Reported | Missed by two: 87 of 123, and it asked for 89. The best from a client who writes little | A talk of 8 rounds before, and marks after. Proposed by the assistant on 2026-12-27 |
| [E59](E59-calls-other-businesses/README.md) | 2026-12-27 | None | Reported | Not taken: it gives back what broke by accident (17% to 72%, 55% to 67%) and not what the client asked for. The eight: 72.3%, or 82.9% with an exam that takes the new step | The machine of the calls in four other businesses, on the corrections of E39. Proposed by the assistant on 2026-12-27 |
| [E60](E60-tell-the-consequences/README.md) | 2026-12-27 | None | Reported | No: seven clients confirmed all that they had asked for | The client is told what their correction stops, and chooses. Proposed by the assistant on 2026-12-27 |
| [E61](E61-tell-it-in-stories/README.md) | 2026-12-27 | None | Reported | No: 77.0% from 77.7%. Of 33 lost rules the client let none pass that was shown plainly: 25 were not in the stories or could not be seen | The client is told stories of a week with their software, against showing it a second time. Proposed by the assistant on 2026-12-27 |
| [E62](E62-the-door/README.md) | 2026-12-27 | None | Reported | Not taken by one line: 79.3% with it, 62.2% without, from 68.8%. It lets through also what the owner wanted to stop | A piece that asks what is new from whoever knows the new version, and lets those of before through with a note. Proposed by the assistant on 2026-12-27 |
| [E63](E63-go-through-the-grid/README.md) | 2026-12-27 | None | Designed | Not decided yet | Every action by eight fixed ways of failing, tried one by one, and the client marks. Proposed by the assistant on 2026-12-27 |
| [E64](E64-the-door-two-kinds/README.md) | 2026-12-27 | None | Designed | Not decided yet | The door again, only for a datum or a step that the call could not know of. Proposed by the assistant on 2026-12-27 |

**Parked on 2026-11-29.** By the owner's decision, E05, E06, E07, E08, E09, E10 and E13 are not worked on until E12, E14 and E11 report. Their records and theses keep their status. The order of work is in [`docs/roadmap.md`](../docs/roadmap.md#now).

T5 (superseded by T17), T6, T7 and T21 have no experiment. Their status is in [`docs/theses.md`](../docs/theses.md). E05's arms, the revision of T15, T20 and T21 are assistant proposals from 2026-11-17 that the owner has not confirmed.

## What has been spent

Recounted from the `data/` folders of E01 and E03.

| Experiment | Runs | Correct runs | Tokens |
| --- | --- | --- | --- |
| E01, counted runs | 18 | 0 | 953,818 |
| E03 | 16 | 0 | 872,057 |
| Total | 34 | 0 of 34 (95% Wilson interval 0% to 10.2%) | 1,825,875 |

E04 has another task, one slot per run, so it is not added to that total. Its exploratory campaign took 20 runs and 206,343 tokens, with 8 correct runs. Its confirmatory campaign took 100 runs and 954,079 tokens, with 40 correct runs.
| E01, aborted first attempt (not counted) | 4 | 0 | 182,597 |

E16 and E17 are the first experiments that cost money. Together: 50 runs of Claude Code with Haiku, US$1.62, as Claude Code reports it. The agents that wrote suites and judged are not in that sum.

## Status values

| Status | Meaning |
| --- | --- |
| `proposed` | A sketch. Arms, metric or criterion are still open |
| `designed` | Arms, metric and controls are written. The criterion is not confirmed |
| `preregistered` | The criterion is fixed and the design is frozen with a tag and a hash |
| `reported` | It ran and the record holds the results |

Verdicts belong to theses, not to experiments: `supported`, `refuted` or `undecidable`, as defined in [`docs/method.md`](../docs/method.md).

## How to read a record

Every record has the same seven sections, in the same order:

1. Verdict per thesis.
2. Design as preregistered.
3. Controls and the exploratory run.
4. Results per stack, then pooled.
5. Deviations from the preregistration.
6. Limits.
7. What changes.

A record that has not run keeps the seven sections and adds, under section 7, the open design questions and what the owner must decide.

## Data

| File | Content |
| --- | --- |
| `data/runs.csv` | One row per run. A byte-identical copy of the harness output |
| `data/report.md` | The harness report. Two things are changed: the endpoint URL is replaced by a description, and the table that names every hidden test is left out |
| `data/attempts.csv` | One row per run with attempt counts, derived by script from the raw per-run data |

Raw workspaces, transcripts and per-run metrics stay outside git. The hidden suites are the judge: no record copies their test names, values or code.

## Adding a record

1. Take the next free number. Numbers are never reused.
2. Copy the block in [`TEMPLATE.md`](TEMPLATE.md) into `E<nn>-<slug>/README.md`.
3. Add a row to the index above.
4. Before the confirmatory run, tag the commit that holds the record as `prereg/E<nn>` and write the harness hash in the record.
