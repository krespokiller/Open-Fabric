# Roadmap

The instrument for E04 is landed on `main` and was hardened on 2026-11-18: the four problems that blocked the preregistration are closed. The judge result of each attempt has been recorded since 2026-11-18. The E04 exploratory campaign ran on 2026-11-18 on the local 7B model: both arms had 4 of 10 runs correct, with no verdict. The owner confirmed the E04 criteria, and E04 was preregistered on 2026-11-21 with the tag `prereg/E04`. The confirmatory campaign ran on 2026-11-22 (100 runs): T22 `supported`, T11 `refuted`, T12 and T13 `undecidable`. The owner reads the verdicts and decides on the amendment to G1. On 2026-11-29 the owner parked that decision, and seven proposed experiments, until E12, E14 and E11 report (see [Parked on 2026-11-29](#parked-on-2026-11-29)). Nothing of the product is built, and no product code is written before a gate in the [decision map](decisions.md#decision-map) is met.

**Since 2026-12-22 the first row is the work in progress.** The owner moved the focus to users of Claude Code and Codex, so what the row "Now" lists below waits.

| Horizon | Work | Theses | Waits for |
| --- | --- | --- | --- |
| **Agents (2026-12-22)** | [E16](../experiments/E16-agent-pilot/README.md) and [E17](../experiments/E17-brief-pilot/README.md) are reported: exploratory, Claude Code with Haiku. The line costs about half; the piece spread its own defects until it was corrected. [E18](../experiments/E18-cost-and-serious-defects/README.md), confirmatory, is reported (2026-12-23): with a gauge 62 of 66 services are correct, without it 13 of 66; the pieces cost more and add nothing visible next to the gauge. Under way: [E19](../experiments/E19-who-writes-the-gauge/README.md), can a cheap agent write the gauge from the brief [E20](../experiments/E20-building-with-its-own-gauge/README.md), pilot of 2026-12-23: one Haiku writes the rules and another builds with the gauge that comes out, 7 of 12 correct services, against 0 of 33 from scratch. On businesses that nobody had seen, [E21](../experiments/E21-building-an-unseen-business/README.md) gives 15 of 16 correct services against 4 of 16, mostly by one trap, and [E22](../experiments/E22-gauge-or-list/README.md) 4 of 8 against 3 of 8. In E22 the fault that nobody repairs is a question that the client was not asked. **Next: [E06](../experiments/E06-piece-questions/README.md), do the contracts find what the client left out better than just asking for questions?** No: plain questions recover 29 of 72 omitted rules and the contracts 19 or 20. With the answers a service meets 53% of the omitted rules against 33%, just under the criterion (19.4 points of 20). Every rule that is asked gets built; 14 of 36 are neither asked nor guessed. **Next: [E23](../experiments/E23-what-to-ask/README.md), ask better, about what the builder would not guess.** Choosing 20 among 60 questions almost doubles what the first 20 find, on businesses already used. On four new ones the services meet 61% of the omitted rules, against 46% with the first 20 questions and 21% with the brief alone, and the criterion is met; no service passes its whole exam. **Next: [E24](../experiments/E24-what-nobody-asks/README.md), the rules that nobody asks about,** half of those that are never guessed. On new businesses 60 lines reach 60% of the omitted rules and 20 questions 41%: more, and under the 65% asked for. **And [E25](../experiments/E25-late-rules/README.md): rules told after the build, all at once, cost 3 to 4 cents and break almost nothing.** Next, one by one: [E26](../experiments/E26-one-by-one/README.md) | T31, then a confirmatory experiment with the gauge that an agent wrote | E19 |
| [Now](#now) | E14 is reported (2026-11-30): T25 `refuted` for Qwen3.5 9B, 37 of 50 correct runs in each arm. E11 stage 1 is reported (2026-11-30), with no thesis: the 4 basic checks caught 0 of the 54 mutants, the 12 public checks 16 and the hidden judge 45. Of the 47 wrong first answers of E04 that build, the 12 checks reject 21. The judge was tuned on 2026-11-30: two holes closed, 23 tests in `hidden`, 61 of 61 for each reference, a new harness hash. The rule coverage of the task outside the five slots is running. E15, an exploratory pilot of the full task with Qwen3.5 9B, is designed and runs after the instrument is tuned. Next in the package: E12 (T27), the freedom ladder with four arms. Nothing of it is built. The harness hash is free to change now | T27 | The owner's answers in section 7 of E12 and its criterion |
| [Next](#next) | E11 stage 2 (T26), the replay against an independent gauge, after E12. Stage 1 left it room: 29 mutants and 26 wrong answers of E04 pass the 12 checks and fail the judge | T26 | The criterion of T26, which is the owner's |
| [Parked](#parked-on-2026-11-29) | E05, E06, E07, E08, E09, E10, E13 and the amendment to G1, parked by the owner on 2026-11-29 until E12, E14 and E11 report. Not worked on; their records and theses keep their status | T14 to T20, T23, T24, T28 | E12, E14 and E11 reporting |
| [Later](#later) | Stronger models, the full E05 (T15 and T16 included), Go as a fifth stack, the frontend gauge | T6, T15, T16, T21, T7 | The owner's decision on model and budget. T14 supported |

This roadmap was proposed by the assistant on 2026-11-17, from the owner's statement of the same day: research first, several theses on several stacks, and decide from the results. The instrument state and the order of the "Now" steps were updated on 2026-11-18. The order of those steps is a proposal of the assistant. The owner's standing instruction of 2026-11-17 is to start testing the theses once the path is clear.

**Next, since 2026-12-24.** [E27](../experiments/E27-old-text/README.md) has ended: an old brief beside the code makes some sessions take out what it does not say (5 of 96), and no remedy is proved. [E28](../experiments/E28-larger-model/README.md) repeated the key tests with Sonnet: it builds all that it is told, 12 of 12 correct, and guesses 27% of what it is not told. So what is not said by the client is the open problem with both models. [E31](../experiments/E31-first-version-asks/README.md) looked for it in the first version: a page about it brings back 97% of what twenty questions left out, but reading again what they had said brings back 96%. So with a client who remembers everything, asking twice is enough, and the open question is a person who forgets. [E29](../experiments/E29-idea-to-application/README.md) asked first on paper whether the rules of ordinary businesses fit in a few sealed machines, and 93% did. Since 2026-12-25 the engine exists, in Go, and passes its gauge. Four of the five businesses that it was made with pass their whole exam. **Stage 2 went against it:** on six businesses that the engine never saw, 0 of 18 services whole, against 10 of 18 by Haiku from scratch with the same words and a third of the money. The engine had no fault; the sheet had. The assistant proposes to seal the chassis and not the business, and [E30](../experiments/E30-chassis/README.md) tried it: **18 of 18 services whole on a small sealed chassis, 9 from scratch and 11 with a page of the same advice**, at 1.24 times the cost. But every hazard that failed from scratch is one mistake, dates that do not exist. [E32](../experiments/E32-rough-treatment/README.md) then treated the 54 services rough, and nearly all stood up to it, from scratch too (268 of 270 checks, 270 of 270 with the chassis): **the chassis has shown nothing beyond the dates**, and its library keeps a person's key in clear in one case. [E33](../experiments/E33-chassis-or-sentence/README.md) then put the repaired chassis against one sentence about dates, on six new businesses with harder exams: **24 of 36 services whole against 17 of 36, `undecidable`, at 2.4 times the cost.** Nothing is built on the chassis for now. Next, proposed by the assistant: the first whole line, small, from an idea to an application that opens in a browser, with a common exam that sends the service back to be repaired where a common mistake appears. E29 was the first bet of [the factory](factory.md), the goal that the owner restated that day.

**Since 2026-12-26, the whole line.** The owner asks for a line that a person enters with an idea and leaves with everything, and gave four large applications of their own to try it with. What it does today and what is known of each station is in [`factory.md`](factory.md#the-line-as-it-is-today-2026-12-27). In large applications one session does as well as the line in parts, for a seventh of the money, and the interview gives 17 and 28 points over the bare idea ([E40](../experiments/E40-line-against-one-session/README.md)). What the order does not say is not built, and of what it says about one in four does not work. One builder takes the place of the parts, and the inspection with a list gives nothing ([E49](../experiments/E49-one-builder/README.md)).

**Since 2026-12-27, show it and correct it.** What nobody said comes out better when the client sees the thing built than when they are asked before. In the largest application, 8 rounds of talk give 67 of 123 rules; shown once and corrected, 96 to 101, with a client who writes about 2,000 words ([E52](../experiments/E52-show-it-built/README.md), [E53](../experiments/E53-from-the-idea/README.md)). With one who writes about 700, 87 at best ([E54](../experiments/E54-two-sentences/README.md), [E56](../experiments/E56-mark-what-is-wrong/README.md), [E58](../experiments/E58-talk-and-mark/README.md)). Every correction can break the calls that other programs make, and a machine gives them back ([E55](../experiments/E55-calls-that-hold/README.md), [E57](../experiments/E57-calls-that-hold-again/README.md)). In order, all proposed by the assistant: whether that holds in four other businesses ([E39](../experiments/E39-show-it-to-the-client/README.md), [E59](../experiments/E59-calls-other-businesses/README.md)); the whole new line in them, from the bare idea; how to bring out more from a client who writes little; then changes asked of what is built, which is where a business spends most of its life. The goal, 90% of an exam that the line has not seen, has not been reached in any large application.

**Since 2026-12-28, on businesses that it had not seen.** The line gives 73.2% and asking the agent directly 40.8%, better in the four; the talk alone already gives 67.7% ([E65](../experiments/E65-new-businesses/README.md)). The goal of 90% is reached in one of the four. A grid of every action by eight ways of failing lifted one server of four ([E63](../experiments/E63-go-through-the-grid/README.md)), and a door for the calls that do not know of a new requirement holds most servers up and is not taken yet, because somebody has to see that something goes through it ([E62](../experiments/E62-the-door/README.md), [E64](../experiments/E64-the-door-two-kinds/README.md)). What costs most now is what the builder forbids by itself: one refusal that nobody asked for takes up to 29 points. Telling the owner, apart and first, what was decided for them takes four servers from 70.9% to 76.7%, and 6 points were asked for ([E66](../experiments/E66-what-we-decided/README.md)). Asking the client before building what the order does not say, about 79 questions, takes six servers from 57.9% to 69.0% and is not taken, because two of them lost more than was allowed ([E67](../experiments/E67-nine-squares/README.md)). In E66 and E67 the same thing brings most down: a refusal that nobody needed, put there by the workshop, by the builder or by a client who hardens the rule when asked. Reading each refusal back to the client as a case took away rules that were real, and was left out before its trial. The simulated client also said yes to rules that are not theirs; with that put right, in both arms, **the sheet of questions is taken: from 63.2% to 72.9%, above in six pairs of six** ([E68](../experiments/E68-a-client-who-does-not-invent/README.md)). The mean is still far from 90%, and two of those six servers pass it. Two later trials are not taken: asking first whom each limit binds ([E69](../experiments/E69-ask-first-whom-it-binds/README.md)) and Sonnet as the one who asks ([E70](../experiments/E70-a-stronger-interviewer/README.md)). They leave two findings: what is written plainly in the order is nearly always built, and one refusal that nobody asked for is enough to bring a whole server down. Looking for those refusals, on the paper or in what was built, does not raise the mean ([E71](../experiments/E71-the-line-to-its-end/README.md): from 77.0% to 77.1%). The first version of the line is closed with the talk, the sheet and one session that builds. All of this is with clients played by a model: the next step is a door through which a person comes in.

**Later on 2026-12-28.** The first version of the line is closed: 77.0% in the mean of ten servers of seven businesses that it had not seen, for about 0.30 dollars each ([E71](../experiments/E71-the-line-to-its-end/README.md)). Chance was measured afterwards ([E72](../experiments/E72-how-much-is-chance/README.md)): 87% of what is lost comes from the order. The next steps, proposed by the assistant:

1. **Refusals as switches.** Done in tuning on 2026-12-29 ([E73](../experiments/E73-whom-a-refusal-binds/README.md), [E74](../experiments/E74-who-hears-a-no/README.md)), in another form: a law that says whom a limit binds, and the client answers each no of the application. What nobody had thought of stays and is written down, because switching it off opened dangers. In six businesses that nobody had seen, no server falls: 84.1% in the mean, 75.8% the lowest. Whether it is better than before is not known, for lack of money for the comparison ([E75](../experiments/E75-six-that-nobody-has-seen/README.md)). Of the 86 tests that are left, 57 are lost in asking and 20 in building. Next, on paper, four questions that are the same in every business, once for each thing that it has ([E76](../experiments/E76-the-same-four-for-each-thing/README.md)). In servers they are not taken: -0.4 points in the nine businesses that did not choose them ([E77](../experiments/E77-asked-once-for-each-thing/README.md), [E78](../experiments/E78-five-that-did-not-choose/README.md)). Next, proposed by the assistant: why one server of each trial falls by itself, and what would show it before it is delivered.
2. **Fewer questions, of every kind.** In ten sheets, 799 questions, two of each three were answered with nothing, and the ones about limits hardly more than the rest (75% against 66%). What was said here before, that limits were the excess, was wrong.
3. **Different kinds of people at the door**: who answers short, who dictates, who leaves it to us, who changes their mind.
4. **A fitting**: the person uses what was built and marks it.

**Since 2026-12-29, a large application to its end.** One application with screens, the administration of residential buildings, made from its order and then gone through promise by promise: 20 and 14 more promises that work whole in two rounds, 4 and 0 lost ([E80](../experiments/E80-each-promise-with-its-proof/README.md), [E82](../experiments/E82-what-was-left-and-what-nobody-promised/README.md)). Neither was taken by its rule: what nobody promised, five serious faults of money and entrance, is still there. The next steps, proposed by the assistant and in this order:

1. ~~A fixed ruler for an application with screens.~~ Done on 2026-12-30 ([E83](../experiments/E83-a-ruler-that-does-not-move/README.md)): a closed list, written once from the order by somebody who sees no application, gives the same total twice. The first large application keeps 42 of 55 with it; the goal is 90 of each 100.
2. ~~**Each thing by each way of going wrong, and each person by each thing**, as numbered promises with their proof, in place of the open request to break it.~~ Tried on 2026-12-30 ([E84](../experiments/E84-what-nobody-promised-as-a-table/README.md)): taken by its rule, by little, and weaker counted by causes. Two thirds of the table was left undone or lost at the gate, and [E85](../experiments/E85-what-was-left-comes-back/README.md) tried that part: not taken, 57 of 76 proved against 64 asked, because two heaps of six were lost whole at the gate.
3. **Another application from its order**, with both, by a line that nobody touches meanwhile.

**Since 2026-12-30, the line next to what a person can do without it.** The same application by three ways, with the same list and the same examiners ([E86](../experiments/E86-three-ways-to-one-application/README.md)): the agent alone with the idea gives 39 of 100, the agent with the order, the pieces and the gate (the kit) 75 and 78 for 16 cents more, and the line 88 for ten times the money. The kit against alone is decided; the line against the kit, 10 and 14 points, is not. The stations from the server to the finish do not beat the kit, and the table and the second pass are what puts the line ahead. No version could be given to a business: the best has 7 causes in the list and 7 serious things apart. What is next, proposed by the assistant and not confirmed:

1. **The kit with the table and the second pass inside it**, run by the person's own agent and held by the gate, against the kit and against the line, on a business that the line has not seen. It is the line of the rule that was not decided.
2. **The gate keeps thing by thing**, not heap by heap: in E84 and E85 four heaps and 32 things were thrown away for one or two promises in each.
3. The pieces that were put right since the kit was cut (the tries, what is tried again, the day and the minus sign, how people get in) go into the kit, with their notices.

**Since 2026-12-31, the same on a business that nothing here had seen** ([E87](../experiments/E87-the-table-inside-the-kit/README.md)). Tool and machinery rental, 60 looks written from the order, half of ordinary use: the kit alone gives 48 of 100, the table handed whole to the same agent 50 and 52, the same with a gate that does not let go 52 and 53, and the table dealt out by a conductor 63, with six serious things of its own, so by the rule it does not win. Ordinary use is 40 to 47 in all four. Item 1 above is answered: the table inside the kit, run by the person's agent, adds nothing that can be told from chance. What was not looked for: a version's own proofs do not say what a person sees. A proof that does what was asked was seen 9 times of 9; one that tries less, 24 of 54; nothing at all, 19 of 56; and the gate cannot tell them apart. What is next, proposed by the assistant and not confirmed:

1. **Who proves is not who builds.** The looks are written from the order before anything is built; an examiner that is not the builder tries them on the screens; the builder gets back which ones were no and not the looks. Against the same kit and the same conductor, judged by a second list that the examiner inside never sees.
2. **The kit owes screens**: nine looks fail in three versions because the server does the thing and no person can reach it. Corrected in the kit's requests.
3. Items 2 and 3 above stand. The gate runs the application's checks on a database of their own since 2026-12-31.

**The same day, item 1 was tried** ([E88](../experiments/E88-who-proves-is-not-who-builds/README.md)). A session that cannot see the code tried each thing of a heap on the screens, in place of the builder's proofs: 63 and 62 of 100 against 45 and 43 for the kit, the same as the dealt-out version with proofs (63), in a third of the minutes and with two serious things of its own in place of six. Adding the order's own promises to what is dealt out gave nothing (62 and 62). The judge's answers were the examiners' in 8 of 19 looks, and three of its thirty yes were mistakes: it sees what it is asked, and the things of the table are not what a person looks at. With the same money it got to 60 of the 95 things; where it got to, ten looks of eighteen turned, and where it did not, none. Five ways of putting the table to work now end between 50 and 63, none nearer than 27 points to 90. What is next, proposed by the assistant and not confirmed:

1. **The whole table, once**: the correction of what the judge answers no leaves the conductor (9 sessions, 0.63 dollars, 11 of 37 turned) and the money goes to the heaps that were not reached. The sum of E88 gives 70 to 75 for it. It is the mark that a stronger operator is read against.
2. **A stronger operator on the same heaps.** The distance to 90 is not in the gate: it is in things that are there with a part missing and in what the table asks for. Whether a stronger model closes it costs more than the owner has allowed, and is asked.
3. Item 2 above (the kit owes screens) stands: five of the nine came by themselves where the line got to.

**The same day, item 1 was tried too** ([E89](../experiments/E89-the-whole-table-once/README.md)), and the sum was wrong. The whole table, built once and corrected nowhere, gave 60 and 57 of 100 with a judge that only tells and 67 and 67 with nobody trying, against 65 and 65 for the judged version of E88 examined again and 45 and 42 for the kit. The 35 things that E88 had not reached were built twice and the looks about them went from 10 to 11 of 22. The judge's yes and no were the examiners' in 17 of 32 looks. Fifteen looks are no in the three built versions, and thirteen of them have never been a yes in the eleven examinations of three trials: eight are things that are there with a part missing. Every built version adds two or three serious things of money that nothing inside sees. What is next, proposed by the assistant and not confirmed:

1. **The plain conductor is the mark**: the heaps of the table one after another, the gate after each, no judge and no correction. 1.30 dollars and 132 minutes after the kit, 67 of 100.
2. **A stronger operator on the same heaps** is still the question for the factory as it was thought, now without the part that was put down to money: whether it turns the fifteen looks. Asked to the owner on 2026-12-31, not answered.
3. **A round with the client**, which can be done with what is allowed: somebody who uses the application from the order says what is missing, the line takes it as its next heaps, and the same list is looked at again. It measures what nothing has measured: whether a change can be asked without breaking the rest.

**The same day, item 3 was tried** ([E90](../experiments/E90-a-round-with-the-client/README.md)), and it is the first trial of the series that came out over what was expected. A stronger model played the owner: with the order and a phone, and no list, it used the version built once and alone and said thirty things that were missing or wrong. The plain conductor took them in three heaps of Haiku, 33 cents and 23 minutes. The same 60 looks, two new examiners: 63 and 60 of 100 before, **82 and 82 after**. No look went from yes to no. The client saw 24 of its 30 things done. Five of the eleven serious things were put right, all asked for by the client, and one was added. Every look that turned is about something the client had said, and seven of the fifteen looks that no build had ever got turned. What is next, proposed by the assistant and not confirmed:

1. **A second round** on the same application: what the client says is left, taken by the line, looked at by new examiners. Whether 90 is reached and what two rounds cost.
2. **The same on an application of another kind**: one of the owner's ideas, by the kit, the plain conductor and rounds. One application is not a result.
3. **The station enters the line**: after the heaps, somebody with the order and a phone uses the application and says what is missing. A stronger model first, then the person who asked. It takes the judge's place.
4. The request for a stronger builder is withdrawn until the rounds have said what they give.

**On 2027-01-01 item 1 was tried** ([E91](../experiments/E91-a-second-round/README.md)): a second round with the same client gave no look, 83 and 82 of 100 before and 82 and 80 after. The client sees 24 of its 28 things done and five serious things of money were put right, with one look broken. Only 2 of its 28 things asked what a look asks. Of the eleven looks left, in seven the client had asked, saw it done, and the look asks for more than the client did. The line does what it is told and ends where its inspector ends. What is next, proposed by the assistant and not confirmed:

1. **An inspector of another kind** on the same start: somebody who goes through the order sentence by sentence on the screens and says what part is not there. Compared with E91.
2. Item 2 above goes on ([E92](../experiments/E92-the-form-on-another-application/README.md)), with a second round of the kind that item 1 supports.
3. The stronger builder is not asked for: the causes say that the builder is not what is short.

**The same day item 1 was tried** ([E93](../experiments/E93-an-inspector-who-reads-the-order/README.md)): from the same start, an inspector who reads the order sentence by sentence against the screens gave 5 points with both examiners, 85 and 88 of 100, and broke no look. The first application now has its curve: kit 42 to 48, heaps 60 to 67, a round with the client 80 to 83, a round with the reader of the order 85 to 88, for 2.64 dollars of the cheap operator. Seven serious things of money that nobody named are in every version. What is next, proposed by the assistant and not confirmed:

1. E92 to its end: the same form from nothing on another application.
2. A third inspector, who follows the money, after E92.
3. The examined copies are given the business's hour, so that a version that keeps its opening hours is not examined at night.

**On 2027-01-01 item 1 ended** ([E92](../experiments/E92-the-form-on-another-application/README.md)): the same form from nothing on an application of another kind, with a new list and new examiners. Kit 40 and 42 of 100, heaps 65 and 65, the client's round 75 and 73, the reader's round 93 and 92, for 2.77 dollars of the cheap operator and no look lost. The rounds are a form: 27 to 28 points here, on a second application. Ninety is met on the whole list and not decided on the score as it was first written, after a fault of the assistant's setup took 12 looks out. Two serious things of money and one of permissions that nobody named are in the last version, and the rounds broke five things that the list does not see. What is next, proposed by the assistant and not confirmed:

1. **The owner sits as the client** of one of their ideas and says what is missing: the point of the definition that only they can give.
2. **The inspector who follows the money**, tried on the two final versions that exist.
3. **The conductor as a thing on its own**, if the owner says that the gate is met: kit, table, heaps, client's round, reader's round, money's round.
4. A second build of one application from nothing, to know how far two builds of this form are from each other.

**The same day items 2 and part of 3 were tried** ([E94](../experiments/E94-an-inspector-who-follows-the-money/README.md), [E95](../experiments/E95-the-line-keeps-its-word/README.md)). An inspector who follows the money took a list of money from 63 to 90 of 100 for 33 cents, and put right none of the serious things that were already known. The builders' own notes showed that the plain conductor never gave a second time what a builder wrote down as left: 18 of 79 things in the heaps of E92, 9 of 30 in the round of E94. The conductor was corrected and the nine were built for 9 cents. Two more examiners then found 10 distinct serious things in that version. What is next, proposed by the assistant and not confirmed:

1. **The owner sits as the client** of one of their ideas. Still the one thing only they can give.
2. **An inspector of permissions**, who has the page of addresses and calls the server as each person who may not.
3. **A stop rule for inspection**: rounds go on until two lookers who do not know of each other share most of what they find. Today they share 2 of 10.
4. **Money and permissions as pieces that are right before any builder touches them**, tried against more inspectors: which of the two closes the gap for less.
5. A second build of one application from nothing with the corrected conductor.

**Item 4 was begun the same day** ([E96](../experiments/E96-a-ledger-and-who-may-in-the-kit/README.md)): a ledger and a piece for who may were written for the kit, and the first application is being built twice from one order and one table, with and without them. Its arm without them is also item 5.

**On 2027-01-02 item 4 ended** (E96). On a new list of money the arm with the ledger has 50 and 40 of 100 against 33 and 23, +16.7 with both examiners, for the same dollars; the builders call the ledger in 22 of 26 addresses of money and keep a second book of their own beside it, and what fails in money comes from that book, from things not built and from screens, never from the piece. The piece for who may was never called. Item 5: the arm without pieces, with the corrected conductor, has 59 and 51 on the 60 looks, within what E89 had. What is next, proposed by the assistant, not confirmed by the owner:

1. **The owner sits as the client** of one of their ideas. Still the one thing only they can give.
2. **The ledger is finished and the gate asks for the second book**: the four faults found in it corrected, what the builders had to copy given by the piece, and the gate closed when a table that is not the ledger's holds an amount owed or paid. Then the same comparison once more, which is also the second build that says how much of +16.7 is one build against another.
3. **The conductor gives again while a deal still builds something**: 4 of 28 builders stopped after their first summary saying that they had run out of a budget nobody gave them.
4. **The next pieces are chosen the same way**, from what builders write from nothing with serious faults. Who may is not one of them as it was made: what fails there is screens and refusals that are not written.
5. An inspector of permissions and the stop rule for inspection, as before.

**On 2027-01-02 item 2 of that list ended** ([E97](../experiments/E97-the-ledger-finished-and-a-gate-for-the-second-book/README.md)), and against what the assistant expected. The arm with the finished ledger has 30 and 37 of 100 on the list of money, against 57 and 50 for the ledger as it was and 43 and 40 for no pieces; the 60 looks hold (55 and 52 against 60 and 53); it cost 1.24 times the dollars and left 20 of 89 things. The gate never asked the ledger anything while the arm was built, nor in E96: a fault of the assistant, corrected and tested after the build, and said in both records. None of the 18 looks of money that fail comes from a second book or from the piece. Four examiners put the same build 17 to 20 points apart on that list. What is next, proposed by the assistant, not confirmed by the owner:

1. **The owner sits as the client** of one of their ideas, and says which of the ways below is worth its cost.
2. **Three faults of the line, before any other build**: a session reads the dollars left of its ceiling as scarcity and stops (5 of 27 sessions, 43 things not built); what a project names in `package.json` is not installed for the next session; the gate had no test without proofs (done).
3. **The list of money is corrected by its author**: the looks that examiners read in two ways are rewritten or taken out, and a difference is called only outside what one build differs between examiners.
4. **What is the same in every business comes made up to its screen**, money first: the key of a provider set by the client, the payment, the return, the end of a deposit in one call, the receipt. One build with that, with the gate that now asks, against the ledger as it was.
5. **One build with a better operator** (the same line, the same order, Sonnet in the place of Haiku): it is the one measure of what is of the business, rules and things not built, that no piece touches. It costs more than the owner has allowed, and is theirs to allow.
6. The four faults found in the finished ledger are corrected; an inspector of permissions and the stop rule for inspection, as before.

## Where things stand (2026-11-18)

| Item | State |
| --- | --- |
| Phase | Validate the thesis before building |
| Instrument | Validated in Docker in the four stacks. Each reference passes 59 of 59 tests: 4 smoke checks, 8 public tests, and the two hidden suites of 21 and 26. The slot instrument for E04 was committed on `main` in `759051f`, and hardened on 2026-11-18. After the judge client fix, `validate-gold` passed 59 of 59 on Next.js and Django three times in a row, and on Spring Boot and Laravel once. The five problems found after the landing are closed, the fifth (per-attempt judge results) on 2026-11-18. Every attempt that builds and starts is judged since 2026-11-18 (see section 3). Since 2026-11-30 `hidden.mjs` has 23 tests and each reference passes 61 of 61 |
| Model | Qwen2.5-Coder 7B Instruct, Q4_K_M quantization, on GPU: about 1,400 tokens per second reading and about 55 writing. The exact identifier is in [`../bench/README.md`](../bench/README.md) |
| Machine | One local RTX 2070 with 8 GB. It only loads the 7B |
| Whole task with the 7B | 34 runs between the pilot and the exploratory run, about 1.83 million tokens, 0 hidden tests passed. The 7B does not work as the instrument for the whole task |
| Theses | On 2026-11-22: T22 `supported`, T11 `refuted`, T12 and T13 `undecidable`, for one 7B model, two stacks and five slots. See [`theses.md`](theses.md) |

## Now

### 1. Land the instrument work (done)

Done on 2026-11-17. The work is on `main` in four commits, pushed to origin:

- `7d84d61`, **loop fixes.** The prompt carries one line per earlier attempt and a warning when an answer repeats the previous one. In Django the startup runs the migrations, so the model no longer writes them by hand.
- `c20ca1c`, **references split into slots.** Five pure functions in Next.js and in Django: `discount`, `cart`, `signature`, `webhook` and `ledger`.
- `bafdac5`, **the arms `kit-bare` and `kit-tests`**, which fill one slot per run.
- `759051f`, **slot checks before a run**, with both kit arms covered by the selftest.

`validate-gold` passed 59 of 59 on Next.js and on Django, and `node --test test/kit.test.mjs` passed 14 of 14. The instrument is described in [`architecture.md`](architecture.md) and [`../bench/README.md`](../bench/README.md).

### 2. The analysis library

`analysis/` holds the statistics library with its tests (194 on 2026-11-18, run with `node --test analysis/` from the repository root). It sits outside `bench/`, so changing the analysis never changes the frozen harness hash. [`model.md`](model.md) is the mathematical model of the claim. The command `analyze` reads a `runs.csv` and applies the decision rule of [`method.md`](method.md):

- A kit arm written as `kit-bare.cart` is read as arm `kit-bare` with slot `cart`, so `--treatment kit-tests --control kit-bare` compares the two arms slot by slot.
- `--stacks` and `--slots` give the planned design, and a planned cell with no runs returns `undecidable`.

The harness report does not compute the verdicts of `method.md`; the analysis tool does.

### 3. The instrument problems

Five problems were found after the instrument landed. They belong to the instrument, not to a thesis. All five were closed on 2026-11-18, and the record of each is in the open items of [E04](../experiments/E04-slot-gauge/README.md#7-what-changes).

| # | Problem | State |
| --- | --- | --- |
| 1 | **The Django judge was unstable.** On Django the reference judgement failed hidden test X15 with "fetch failed" in 5 of 13 runs | Closed on 2026-11-18. The judge client (`req()` in `bench/suites/lib.mjs`) now sends `Connection: close`. Cause: gunicorn closes an idle keep-alive connection after 2 s and Node fetch reused it. With 16 clients over 90 s on Django, 46 of 1,734 requests failed before and 0 of 1,734 after |
| 2 | **The harness hash skipped the gold reference.** The kit arms install the reference and the judge scores it | Closed on 2026-11-18. `experimentHash` includes `stacks/*/gold` and hashes text with CRLF turned into LF, so one commit gives one hash on any checkout. Results directories created before this change refuse to resume |
| 3 | **The piece shared example values with one hidden test.** The piece given to the `of-spec` and `of-code` arms (`bench/arms/openfabric/piece.md`) had example values that one test of the independent suite `hidden2` also asserts. It was recorded as a limit in [E01](../experiments/E01-pilot-full-task/README.md#6-limits) and [E05](../experiments/E05-line-vs-workshop/README.md#6-limits) | Closed on 2026-11-18. The two example rows now use other amounts, and `bench/test/arms-leak.test.mjs` fails if any amount asserted by a hidden suite appears in a file under `bench/arms/`. The new hash must be recorded before a run gives the piece to a model |
| 4 | **The report counted "fully correct" on one hidden suite** | Closed on 2026-11-18. `bench/src/report.mjs` counts a run as correct only when it passes both suites ("Runs passing both suites"). `runs.csv` gained the columns `slot`, `gauge_pass` and `correct` |
| 5 | **Per-attempt judge results.** The hidden suites ran only at the end of a run, so no arm could be scored at its first attempt (the "calls held equal" rule of [`method.md`](method.md)) and the sensitivity and specificity of the gauge could not be estimated | Closed on 2026-11-18. Both hidden suites run after every attempt that builds and starts, on the same app instance, and the result goes to `metrics.json` only. `runs.csv` and the new `attempts.csv` record it |

Other changes of 2026-11-18, none of them a problem found by an experiment:

- **Resume check.** `--slots` and the list of kit arms with their slots are stored in `meta.json` and compared on resume. A resume with another slot list is refused.
- **Kit feedback.** In a kit run, build output and app logs go through `kitFeedbackText` (`bench/src/prompts.mjs`) before they reach the model. Lines that quote files other than the slot file are removed and replaced by one note. Reason: when a slot does not export the name an installed file imports, Next.js prints a code frame of the installed file, and Python tracebacks quote installed source lines.
- **The `of-code` arm bug.** The `of-code` prompt was built with `piece.split('## 1.')`, which also matches inside `### 1.1`, so the arm never received the business rules. It was in place when [E01](../experiments/E01-pilot-full-task/README.md) ran (2 `of-code` runs, Next.js). Fixed by cutting the piece by position, with a unit test. The outcome of E01 does not change; a dated correction is in its record.
- **Unit tests.** `bench/test/` holds 56 tests (`kit.test.mjs`, `harness.test.mjs`, `arms-leak.test.mjs`, and `attempt-judge.test.mjs`, added on 2026-11-18). The command is `node --test "test/*.test.mjs"` from `bench/`; the form `node --test test/` fails on Node 22 on Windows.

### 4. Run E04

[E04](../experiments/E04-slot-gauge/README.md) tests the gauge at slot level (T11 to T13) on the local 7B, in Next.js and Django. The per-attempt judge result (item 5) is done, and the exploratory campaign ran on 2026-11-18: 4 of 10 correct runs in each arm, the gauge in view detected wrong code far more often, and no run was repaired after its first attempt. T22 was proposed from it. The numbers are in the record.

The confirmatory campaign ran on 2026-11-22: 100 runs, one look. T22 is `supported`, but its estimate of 20 points is below the d* of 30 points, and the whole difference comes from the `signature` slot. T11 is `refuted`. T12 and T13 are `undecidable`. The owner reads these verdicts and decides on the amendment to G1. The verdicts are in [`theses.md`](theses.md#verdicts-of-e04-2026-11-22).

| Step | What happens | State |
| --- | --- | --- |
| Controls | The reference with one slot left unfilled, per slot and per stack. The reference alone, three times in a row on both stacks | Done on 2026-11-11 and 2026-11-18 |
| Per-attempt judge results | The instrument judges every attempt, so every arm can be scored at its first attempt and the gauge's sensitivity and specificity can be estimated | Done on 2026-11-18 |
| Exploratory campaign | One run per cell, 20 runs, 10 per arm, in its own results directory. It measures the time per run and looks for a floor or a ceiling. Redesign if `kit-bare` is correct in 9 or more of its 10 runs, or if both arms have zero correct runs at the unfilled-slot level | Done on 2026-11-18. 4 of 10 correct in each arm; the redesign rule did not trigger |
| Revise the criterion | T11 asked for 20 points with 25 runs per arm, which cannot be detected. The assistant proposed on 2026-11-18 d* = 30 points, a stratified exact test, and 100 or 120 runs. See [`theses.md`](theses.md#t11-was-revised-on-2026-11-18) | Proposed on 2026-11-18. Confirmed by the owner on 2026-11-21 |
| Confirm | The owner confirms the criteria of T11 to T13 and T22, the plan of 100 runs, and the slot list | Done on 2026-11-21 |
| Preregister | The tag `prereg/E04` and the harness hash freeze the design | Done on 2026-11-21: tag `prereg/E04`, harness hash `3b3adef503d66d97` |
| Confirmatory run | On the local 7B | Done on 2026-11-22: 100 runs, one look |
| Report | Published whatever the outcome. The registry and this roadmap are updated | Done on 2026-11-22: the verdicts are in the record and in [`theses.md`](theses.md) |

## Next

The work of the next stretch is the package of 2026-11-29: E14, E11 and E12, in the order of the table above. It is described under "E14, E11 and E12" below. Everything the owner parked follows under [Parked on 2026-11-29](#parked-on-2026-11-29). Those sections keep the earlier dated material.

### Parked on 2026-11-29

On 2026-11-29 the owner decided, in words translated from Spanish: "Park E05 to E10, E13 and the amendment to G1 until these three report." The three are E12, E14 and E11. The owner's reason, translated: there are nine proposed experiments that have not run and that is noise. Parked means not worked on. The records and the theses of E05, E06, E07, E08, E09, E10 and E13 stay as they are, with their status unchanged, and the amendment to G1 stays open until the three report. The sections below are marked where they list a parked item.

### E05 local variant (7B), if the owner chooses it (parked on 2026-11-29)

[E05](../experiments/E05-line-vs-workshop/README.md) tests T14, T15, T16 and T20. Its local variant uses the 7B and the existing bench. It can read only T14 and T20: `workshop-gauge` is not specified for it, and T16 cannot be measured when `workshop` has no correct runs. The full E05 needs a stronger agent, so the model and budget decision gates it. The owner has not chosen the local variant.

| Element | Design |
| --- | --- |
| Arms, all inside the same stack | `workshop` writes from scratch. `workshop-gauge` writes from scratch with the visible gauge. `line` gets the pieces installed deterministically and the model fills the gaps |
| Stacks | Next.js and Django, at least |
| What `line` does | It fills all five slots in one run |
| What `workshop` does | It writes the whole service. So far it has 0 correct runs in 34 |
| Primary metric | Correct run: every test of both hidden suites passes |

**Why "correct run" is the metric.** Round 2 was discarded because its criterion was met by construction: it asked for 90% of the hidden tests, and only 7 of the 21 depend on the discount slot. "Correct run" asks for every test. A run with one wrong slot does not count, so `line` can fail.

**A point to settle before preregistering.** With the 7B, `workshop` sits at the floor. [`method.md`](method.md#exploratory-campaign) redesigns an experiment when the exploratory run shows an arm at 0% or 100%. T16 compares cost per correct run, which is undefined for an arm with no correct runs. The exploratory run of E05 shows whether the 7B scope can be preregistered or whether E05 waits for a stronger model.

### Then E07, E06 and E08 (parked on 2026-11-29)

| Order | Experiment | Thesis | What it answers | Note |
| --- | --- | --- | --- | --- |
| 2 | [E07](../experiments/E07-independent-gauge/README.md) | T18 | Does a gauge written by someone else detect more than one written by the same model? | It adds the arm that E04 lacks, where the model writes its own tests. That is the strongest objection to E04 |
| 3 | [E06](../experiments/E06-piece-questions/README.md) | T17 | Do the piece's questions recover the rules the client did not say? | It tests promise 2 with a simulated client |
| 4 | [E08](../experiments/E08-composition/README.md) | T19 | Do pieces that pass separately pass together? | It is the first experiment beyond the checkout task: a live-sales mix |

### E14, E11 and E12: the package of 2026-11-29

The owner approved a package of five decisions on 2026-11-29, on a proposal of the assistant, after the assistant read the E04 answers: "go, let's go with that package" (translated from Spanish). The decisions are in the [decision log](decisions.md#decision-log). The three records below were written on 2026-11-29. The owner approved the idea of each, and every design detail inside them is a proposal of the assistant. No criterion is set.

- [E14](../experiments/E14-engine/README.md) (T25), the engine, runs first. It is the design of E04 with only the model changed: candidate Qwen3.5 9B in 4 bits, local, 100 runs, on the frozen instrument of E04. The hashed folders at HEAD are identical to the tag `prereg/E04` (checked on 2026-11-29), so it keeps the harness hash of E04 only if it runs before any new arm lands. Order: the load check, the exploratory campaign of 20 runs, the owner confirms the criteria, the tag `prereg/E14`, the confirmatory campaign. The proposed primary comparison is `kit-tests` against `kit-bare` on correct runs, with the criterion of T11 in E04; the loop is secondary. The owner confirmed it on 2026-11-29. **Reported on 2026-11-30:** T25 is `refuted` for this model, 37 of 50 correct runs in each arm; between the two campaigns the correct runs went from 40 to 74 of 100, described and not tested.
- [E11](../experiments/E11-gauge-replay/README.md) (T26) has two stages. Stage 1 is new: rule coverage of the gauges, with no model and no criterion. Mutants of the reference with one rule removed, plus the distinct wrong answers of E04, judged by the 4 basic checks, the 12 public checks and the hidden judge. The script lives in `bench/controls/`, outside the hash, so it can be built in parallel with E14. Stage 2 is the replay against an independent gauge, unchanged, after stage 1. It answers the question E04 left open about P1: how many wrong answers a gauge lets through. Stage 1 ran on 2026-11-30. The 4 basic checks caught 0 of the 54 mutants, the 12 public checks 16 and the hidden judge 45. Of the 47 wrong first answers of E04 that build, the 12 checks reject 21. The judge lets 9 mutants through: by the assistant's reading, 4 are rules it cannot see and 5 are holes in it.
- [E12](../experiments/E12-piece-knowledge/README.md) (T27) is the freedom ladder, with four arms and one call per run: `kit-bare` (the file of one function), `kit-rule` (the task paragraph copied next to the gap), `kit-frame` (the model writes only the body) and `kit-params` (the piece ships the parametrized function with no defaults and the model writes only the values). 200 runs, about 5.4 hours on the 7B. The primary comparison is `kit-params` against `kit-bare` on correct runs. The criterion is not set. The helper and the arm `kit-piece` of the earlier draft no longer exist, and the second model is no longer a block of E12. The three new arms change the harness hash, so they are built after the campaign of E14 ends.

The order is the one of the table at the top. T25 does not need the new arms. The order between E12 and E11 that was open before 2026-11-29 is closed: E14 first, E11 stage 1 in parallel, E12 after E14, E11 stage 2 after stage 1.

### E13, from the owner's thesis of 2026-11-22 (parked on 2026-11-29)

[E13](../experiments/E13-full-line/README.md) (T28): the service built station by station with a gauge after each, against the service asked for whole. An outline only, and parked by the owner on 2026-11-29 until E12, E14 and E11 report. It comes after E12, because with the stations of E04 a line of five would deliver no correct service. It overlaps with E05, and whether the two are merged is open.

### E09 and E10, proposed on 2026-11-21 (parked on 2026-11-29)

Both were proposed by the assistant on 2026-11-21, after the owner's request of that day. Neither is designed or confirmed, and neither needs a paid model. See [`product.md`](product.md#deterministic-first). The owner parked both on 2026-11-29. Before that date the order was E11, then E09, then E10.

- [E09](../experiments/E09-finding-the-piece/README.md) (T23) comes first of the two: it needs no verdict, no Docker and no paid model.
- [E10](../experiments/E10-lessons-from-the-gauge/README.md) (T24) comes second: its lessons come from the attempts of E04, whose analysis is done on 2026-11-22.

## Later

| Item | Thesis | Condition | What it involves |
| --- | --- | --- | --- |
| Stronger models | T6, and a repeat of the theses that matter for the product | The owner decides the model and the budget. Today only the local RTX 2070 with the 7B is available | A real agent in non-interactive mode, with its cost measured. A variant of the checkout task with rules the piece does not carry. An exploratory run of one run per cell before any criterion is fixed |
| Go as a fifth stack | T21 | Only if T14 is supported | The checkout reference in Go with PostgreSQL, split into pieces with a gauge and questions, plus deterministic scaffolding. It enters the bench when it passes 61 of 61 with the current suites, which are black-box HTTP, and its no-model controls have run |
| The frontend gauge | T7 | Not set | A UI piece with end-to-end tests. The criterion is fixed before the piece is written |

The Go stack is code for the experiment, not for the product. It lives in `bench/`.

## Gates

### Before any confirmatory run

Every experiment passes these, in this order. They come from [`method.md`](method.md).

1. The no-model controls pass.
2. The exploratory run shows no floor and no ceiling.
3. The planned runs can detect the criterion.
4. The owner confirms the criterion.
5. The tag `prereg/E<nn>` and the harness hash freeze the design.

### Before building anything

Each gate is a row of the [decision map](decisions.md#decision-map). The map is a proposal that the owner has not confirmed.

The approaches behind these gates, and the rungs each one climbs, are in [`product.md`](product.md).

| Gate | Fed by | Opens |
| --- | --- | --- |
| G1 | E04 (T11) or E07 (T18) | Gauge tooling for existing stacks |
| G2 | E05 (T14 and T15) | The catalog and the deterministic assembler |
| G3 | E05 (T20) | Multi-stack, or a focus on the stacks where the advantage holds |
| G4 | The experiment for T21, not assigned yet | A stack of its own |
| G5 | E06 (T17) | Pieces that carry business questions |
| G6 | E08 (T19) | Blueprints composed from the catalog |
| G7 | E05 (T14 refuted) | Stop the assembly line, publish the benchmark and the negative result, keep only what RQ1 supports |
| G8 | E09 (T23) | The catalog index and its query interface, or else pieces taken from an approved manifest |
| G9 | E10 (T24) | The lesson store of the line |

### Decisions that only the owner can make

They are listed in [`decisions.md`](decisions.md#open-questions). One of them blocks work on this roadmap: the model or agent and the budget, which the full E05 and every "Later" item with a stronger model need.

## What replaced the plan of 2026-11-16

The earlier record had a plan in eight phases. Every phase has a place in this roadmap.

| Phase | Plan of 2026-11-16 | Exit condition then | Where it is now |
| --- | --- | --- | --- |
| 0 | The owner confirms the open and recommended decisions | Language, frontend, piece delivery, agent and budget confirmed | [Open questions](decisions.md#open-questions). Only the model and the budget block work |
| 1 | Round 3 as designed, with the 7B | T11 to T13 decided or reported as undecidable | Now: E04. The instrument is landed |
| 2 | A minimal line inside `bench/`: the checkout reference in Go with PostgreSQL, split into pieces with a gauge and questions, and deterministic scaffolding | The Go reference passes 61 of 61 with the current suites. No-model controls run | Later: Go as a fifth stack, only if T14 is supported. The `line` arm is built first in the existing stacks |
| 3 | A real agent in non-interactive mode, with its cost measured. A variant task. An exploratory run of one run per cell | No floor and no ceiling. The criteria of T14 to T16 fixed with a preregistration tag | Later: stronger models. The E05 local variant (7B) may run first, if the owner chooses it |
| 4 | Experiment A: T14 to T16 | The report is published, whether the criteria are met or not | Next: the E05 local variant, if chosen, with T20 added. The full E05 waits for a stronger model. Parked on 2026-11-29 |
| 5 | Experiment B: T17 and T18 | The report is published, whether the criteria are met or not | Next: E06 and E07, as two experiments. Parked on 2026-11-29 |
| 6 | Experiment C: T19, with the live-sales mix | The report is published, whether the criteria are met or not | Next: E08. Parked on 2026-11-29 |
| 7 | The decision to build | Proposal: the product is built only if T14 and T17 are met. If T15 is not met, the verification layer is built on top of existing frameworks | The [decision map](decisions.md#decision-map) |

## Limits the plan carries

- **Same author.** The line, the pieces and `hidden` have the same author. `hidden2` is independent. One test shared example values with the piece until 2026-11-18 (problem 3 under "Now", closed), so E01 carries a limit for the two arms that received the piece.
- **One base task.** Everything uses the checkout until E08.
- **Simulated client.** T17 says nothing about a real business person.
- **One small model.** Every result so far has the scope of one 7B model. A result with a 7B says nothing about a frontier agent.
- **Cost and drift.** Runs with a real agent cost money, and the model changes between runs that are months apart.
- **Shrinking benefit.** The measured benefit of aids for agents shrinks with each model generation. A result in favour today may not hold.
- **Research figures.** Several figures in the research come from a vendor or from a single run. The report marks which. See [`../research/README.md`](../research/README.md).
