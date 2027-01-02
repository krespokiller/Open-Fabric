# The factory: machines, parts, operators and stations

**The philosophy is the owner's and it does not move. The design below is the assistant's proposal of 2026-12-24, and it is meant to be corrected by the results.** Nothing of it is built.

## What does not move

The owner, on 2026-12-24 (translated from Spanish and shortened): software is no longer written from scratch. The factory takes code that is already there, very well engineered, on polished stacks, low level, working in the best way and as hard to break into as possible, and assembles it, as a real industry makes cars by the thousand. The industry studied its lines, what to automate, who operates the machines and which machines they are; this has to be thought out and defined in the same way, with Sonnet, Haiku, Opus and perhaps a person at the stations. A person arrives with an idea and leaves with everything: infrastructure, backend, frontend, and an interface made with them in a pleasant way. It can evolve and improve, and the philosophy stays.

From that, one test for every station: **if an agent is writing common code there, the station is wrong.**

## What the experiments say about it so far

| Fact | Where | What it means here |
| --- | --- | --- |
| When the part fits the business, assembling works: 9 of 11 correct against 0 of 11 from scratch, and 11 of 11 with a gauge (8 of 11 with the gauge alone) | [E18](../experiments/E18-cost-and-serious-defects/README.md), `booking` | The philosophy has a case where it wins clearly in correct services |
| Over the three businesses, the pieces cost 1.84 times where they existed and lost to the gauge alone, 13 against 30 of 33 | E18 | The way of assembling was bad. The agent got the source of the part and edited it |
| An expert who adapted the parts kept 72% and 55% of their lines | E18 | The parts were being filed to fit, which is what interchangeable parts came to end |
| In published data, a part used without changes costs about 5% to 20% of a new one, and one changed by a quarter costs about 70% | [Reuse study](../research/2026-12-reuse-and-agents/README.md), snippets not read | The gain is lost in the filing |
| 7 of 10 parts had a serious or medium defect that the tests of their author did not see | E18 | A part needs an inspector who is not its maker. A shared part is also a shared fault |
| **With an engine that does everything from an order sheet, 0 of 18 services whole against 10 of 18 from scratch, at 3.3 times the cost.** The engine had no fault. The sheet did: the operator renames, or does not find how to say it | [E29, stage 2](../experiments/E29-idea-to-application/README.md) | The order language is the wrong part to seal. See the correction below |
| What the client does not say is not built | [E23](../experiments/E23-what-to-ask/README.md) | A perfect line makes the wrong car if the order is incomplete |

**The conclusion that this design rests on, to be tested:** the parts were right and the assembly was wrong. An agent must not receive code to edit. It must fill in an order, and a machine must do the rest.

## Correction of 2026-12-25: seal the chassis, not the business

**Proposed by the assistant, not confirmed by the owner.** The conclusion above was tested and is false in that form. An agent that fills in a sheet for the whole business loses against the same agent writing code. The two rows of the last table of this page that foresaw it have happened: the order was filled in badly, and it cost more.

What stays is the philosophy: what is common is not written from scratch. What changes is where the cut goes.

| | First design | Proposed now |
| --- | --- | --- |
| **Sealed** | The whole server, with the business described in a sheet | The chassis: the way in of data, keys and permissions, repeated calls, money, transactions, events, files, look, start-up |
| **Written by the agent** | A sheet in a language that it does not know | The business, in code, on top of the chassis: small, disposable, free in its names and shapes |
| **What is kept** | The sheet | What the client said, in their words and up to date, and the tests that come from it. The code can be made again |
| **What a failure looks like** | Something cannot be said, and the line stops | A rule is written wrong, and a test sees it |

The test at the top of this page stays as it is: if an agent is writing common code there, the station is wrong. [E30](../experiments/E30-chassis/README.md) tries it against writing from scratch, and against one page of advice with no code at all, which is the cheap explanation. If one page does the same, the chassis is not worth making for this, and it is said.

**Result, 2026-12-25:** the page does not do the same. 18 of 18 services pass both exams whole on the chassis, 9 from scratch and 11 with the page, and the chassis costs 1.24 times what from scratch does. The correction holds for the server, with a complete brief, Haiku and Next.js. All the failures of hazards from scratch are one kind of mistake, a date that does not exist, so one sentence may do much of the same; that is what comes next. It is exploratory, and it says nothing of screens, files or start-up, which the chassis does not have yet.

**Result, 2026-12-26:** [E32](../experiments/E32-rough-treatment/README.md) treated the 54 services rough, and the ones from scratch stood up to it as well as the ones on the chassis (99.3% and 100% of the checks). So the gain shown is the dates and nothing else, and the library has a fault of its own: a person's key can stay readable among the answers it keeps. A shared part spreads its mistakes as well as its virtues: that one is in 18 services of 18. The chassis has not earned its station yet. It has to win against one sentence about dates, on businesses that nobody has used.

**Result, 2026-12-26:** [E33](../experiments/E33-chassis-or-sentence/README.md) put the chassis against one sentence about dates, on six new businesses with harder exams. The rule cannot decide: 24 of 36 services whole against 17 of 36, at 2.4 times the cost. **So the chassis has not earned its station.** Three things for the design come out of reading the failures, and none is proved:

- On the chassis the agents make few mistakes of their own, 5 against 33. Its guide adds 14, because it decides something that is of the business. A guide says what is there; the brief says how much, to whom and when.
- All the agents read the whole library, and over 100,000 tokens of context each token costs five times more. A sealed part arrives closed, and a station is small.
- Half of the mistakes from scratch are the same in any business. A common exam that sends the service back is the other way of not writing the same thing wrong a thousand times, and it has not been tried on what is common.

The engine is not thrown away. It passes its gauge and an attacker, and its mechanisms are what a chassis is made of. No more is built on its sheet for now.

## The line as it is today (2026-12-29)

What exists in [`bench/line`](../bench/line) and works from end to end, with Haiku. It is not the factory of this page yet: it says which of its stations are filled and by what.

| Station | What does it | What is known of it |
| --- | --- | --- |
| **The door** | `person.mjs`: a real person comes with an idea and talks, one turn each time, by text or by voice, in their language. It goes from the talk to the reading back and to the questions that are left, and ends with the order | New on 2026-12-28. It asks what `talk.mjs` and `sheet.mjs` ask, with the same words, four things each time and 40 questions at the end and not 80. What it decides by itself is never a limit or a penalty, after what [E70](../experiments/E70-a-stronger-interviewer/README.md) found. Tried once with an invented business and with no measure yet: no person has built with it |
| **Interview** | `talk.mjs`, the plain talk, or by parts for a large business (`--parts`) | The plain one takes 43% of a large business to the order, and by parts 71% with 38 to 50 rounds ([E41](../experiments/E41-interview-by-parts/README.md)). Two short forms do not keep the gain ([E43](../experiments/E43-short-interview-by-parts/README.md), [E44](../experiments/E44-one-more-round/README.md)). It is the weakest station. Asking afterwards what the order does not say (`sheet.mjs`, about 79 questions) lifts six servers from 57.9% to 69.0% and is not taken: in two of them the answers or chance took away more than was allowed ([E67](../experiments/E67-nine-squares/README.md)). **Tried again with a client who does not make up rules, it is taken**: from 63.2% to 72.9%, above in the six pairs ([E68](../experiments/E68-a-client-who-does-not-invent/README.md)). It asks 80 questions, which is a lot for a person. Asking first whom each limit binds gives 84.8% against 83.1% and is not taken ([E69](../experiments/E69-ask-first-whom-it-binds/README.md)), and neither is Sonnet as the one who asks, 69.0% against 78.5% ([E70](../experiments/E70-a-stronger-interviewer/README.md)). What brings a server down is one refusal that nobody asked for. Looking for it on the paper, or in a list of what was decided, does not find it ([E71](../experiments/E71-the-line-to-its-end/README.md)) |
| **Plan, modules, screens, finish** | `fabric.mjs`: one session for each, and each goes on from what the one before left. A session whose money or time ends hands over to a fresh one, and if the account runs out the line waits until it is renewed and goes on | From an order that says everything, the builder passes 341 of 344 ([E38](../experiments/E38-house-standard/README.md)). **The parts do not beat one session**: with the same order, 62% and 58% of what a large application needs against 63% and 60%, for seven times the money ([E40](../experiments/E40-line-against-one-session/README.md)). By its rule the parts go. One session passes 118 of 123 rules of the largest application when the order says everything, for 1.33 dollars, and an inspection with a list adds nothing ([E49](../experiments/E49-one-builder/README.md)) |
| **The paint shop** | [`pieces/interface`](../bench/line/pieces/interface/README.md): finished screen pieces on an open-source set (Mantine, MIT). The session puts them together and chooses the look of the business | Two readers who did not know which was which preferred it to screens drawn from nothing in 21 of 24 answers, and the server lost nothing ([E45](../experiments/E45-finished-interface/README.md)). Simpler ones tied with them: what decides is that a screen says what the person came for, and not that it has less ([E47](../experiments/E47-simple-screens/README.md)) |
| **Show and correct** | A session writes how the application really works, part by part, the client says what is not so (`show.mjs`), and another session puts it right | From 67 to 96 of 123 rules after a short interview, none lost, for 2.22 dollars. The long interview gives 89 ([E52](../experiments/E52-show-it-built/README.md)). From the bare idea, without any interview, it gives 101, and a second round adds 3 ([E53](../experiments/E53-from-the-idea/README.md)). All with a client who writes a lot. With one who writes less than half it gives 65 ([E54](../experiments/E54-two-sentences/README.md)), and 72 if they only mark the sentences that are wrong ([E56](../experiments/E56-mark-what-is-wrong/README.md)), or 87 with a talk of 8 rounds before ([E58](../experiments/E58-talk-and-mark/README.md)). The correction also breaks how the server is called. A machine that repeats the calls of before finds it, and a session repairs it for some 0.25 dollars: from 8 to 98 rules without help in the best one. Its rule was not met in all, and it is not taken yet ([E55](../experiments/E55-calls-that-hold/README.md), [E57](../experiments/E57-calls-that-hold-again/README.md)). In four other businesses the correction alone goes from 68.8% to 63.8%, because two of eight servers fall ([E39](../experiments/E39-show-it-to-the-client/README.md)). The machine undoes the accidents and leaves what the client asked for: 72.3%, or 82.9% if the exam takes the step that a client added ([E59](../experiments/E59-calls-other-businesses/README.md)). Told what they stop, the clients confirm it ([E60](../experiments/E60-tell-the-consequences/README.md)). Of what still fails, 7 of 122 tests are lost in building and 55 in how it is shown ([E61](../experiments/E61-tell-it-in-stories/README.md)) On four businesses that it had not seen, by a grid and marks, it adds 5.5 points to the talk, half a point under its rule ([E65](../experiments/E65-new-businesses/README.md)). A short list of 25 to 29 lines, only with what nobody asked for, gives 5.8 points in four servers and was not taken ([E66](../experiments/E66-what-we-decided/README.md)) |
| **To sum up early** | The builder sums up its conversation at 100,000 tokens (`--window` of `session.mjs`) | In eight servers of four businesses, 69.0% against 68.8% for 0.155 dollars and not 0.427, and slower ([E42](../experiments/E42-sum-up-early/README.md)). Not tried in a large application |
| **How people get in** | [`pieces/entry`](../bench/line/pieces/entry/README.md): codes that are sent or handed over, passwords, sessions, and the count of who tries too many times | New on 2026-12-30. Every application wrote its own. In the collections one the limit of tries never arrived, and nobody could enter without paying for a message service. Tried against a real database, 12 calls at once included; not yet in an application that the line makes |
| **To call back** | [`pieces/NOTICES.md`](../bench/line/pieces/NOTICES.md) and `make.mjs --recall`: what was wrong in a piece, how it is recognised, and a session that puts it right in an application that was already made | New on 2026-12-30. The fault of the tries was of the piece `turns/`, not of who built: what is refused left nothing written, the count included. A piece that everybody carries takes its faults everywhere. Tried once the same day, on the collections application: 3 sessions (the recall and two mends), 36 minutes, 0.23 dollars, and the gate opened. Before it, 25 wrong codes in a row were all answered as wrong and the right one then let the person in; after it, the sixth try and every later one was stopped, the right code included. The session reports three of the four notices done, one of them checked only in the database and the code; the fourth was written after it began. One application, no examiner: it is a first sign, not a measure |
| **The agent that talks** | [`pieces/agent`](../bench/line/pieces/agent/README.md): the turn of a conversation, with the model behind a door that can change, the limits in the tools of the server and the memory of what was done | Each session made its own with fixed sentences, and it was the worst part of all of them (E40). With a real model and tools with limits, 21 of 22 ordinary conversations and all of 16 with people who press and deceive ended as they should ([E50](../experiments/E50-agent-that-talks/README.md), [E51](../experiments/E51-agent-under-pressure/README.md)). Three safeguards were tried and made it worse. It has not yet been put in an application by a session |
| **Touch up** | `touch.md`: a session receives what people said when they looked at the screens, and puts it right | Ten of ten points for 0.78 dollars, and from a tie to 75% of the pairs against the best version before ([E48](../experiments/E48-what-people-saw/README.md)). Who looks is in the line since 2026-12-29 (below) |
| **Break and repair** | One session tries to break what the others believe finished, and another repairs what it saw | From 73 to 77 of 92 checks, and nothing lost, for 1.14 dollars. Not taken by one check: the one that repairs puts right all that it is told, and the one that breaks finds a third ([E46](../experiments/E46-break-and-repair/README.md)). In a large application with screens it found six things and none of the five serious ones that were known (E82) |
| **A table of what can go wrong** | `table.mjs` lists from the order the money, the doors, what comes from outside, the decisions and the people, a program crosses them with the words of HAZOP and STRIDE, and each box that has an answer is one more promise with its proof | One large application: closed 11 of 19 and 11 of 20 of what was wrong, against 4 and 5 of break and repair, for 1.45 dollars. **Taken by its rule, by little**: by causes it is 4 of 14, and it broke 2. The sessions left 53 of its 76 things without doing ([E84](../experiments/E84-what-nobody-promised-as-a-table/README.md)) |
| **One command** | `make.mjs`: from the order to the application. The server; then other sessions go through the order looking for what is missing, four at most; then the screens of each kind of person, and the finish. It can be resumed and hands over to a fresh session when one runs out | New on 2026-12-28, for applications with screens. One large application made whole, the administration of residential buildings: 24 sessions, 318 minutes, 2.38 dollars. The gate was open, and an examiner who tried on a phone the 110 things that the order promises found 65 that work whole, 31 in part, 8 that do not work and 6 that are not there, with faults of money and permissions among them |
| **Each promise with its proof** | `promises.mjs` numbers what the order promises, sessions do each one on the screens and leave a small program that does it again, and the gate runs them all (`proofs.mjs`) | One application, from 63 to 83 of 110 promises that work whole for two examiners who did not know which was which, for about 2.85 dollars. **Not taken**: 4 that worked stopped and 3 were allowed, because the list had promised the opposite of an answer of the client. ([E80](../experiments/E80-each-promise-with-its-proof/README.md)). The 77 that were left, in a second round: 14 more whole and none lost, for about 1.95 dollars. **Not taken** either: five serious faults that no promise speaks of are still there ([E82](../experiments/E82-what-was-left-and-what-nobody-promised/README.md)). Not tried in another application |
| **The gate** | `gate.mjs`, without a model, after each station: it builds, starts on a database that nobody has used, puts the data in twice, runs the checks and starts again. From the screens on, `eyes.mjs` goes in as each person, on a phone and on a computer, opens every page and presses what opens something. What it refuses goes to a session that mends it, two times at most | New on 2026-12-28. It closes on an application that six stations had given as finished and did not start. The eyes open on screens that are good and close on bad ones, and see the faults put there on purpose. They do not say whether a screen is good, only that it has nothing that nobody would show |
| **Who looks** | `viewer.mjs`: a model looks at each picture that the gate left, as the person who uses that page, and has to answer for each one. What it says goes to sessions with `touch.md`, 35 things at most in each, every thing with its number and its answer | New on 2026-12-29, one application. Of 16 faults that the assistant had written down before trying it, it saw 12, two by halves and missed two (a list of ten links in no order, and a mark drawn alone in its line). It says much more than those (196 things in 48 pictures, for 0.055 dollars) and nobody has measured how much of that is worth doing |
| **Whom a refusal binds** | `bound.mjs`: a law put in the order. A limit binds whoever does the thing for themselves, and not the people of the house who do it for somebody, unless they are named. No model | In tuning, from 70.5% to 80.4% in five servers ([E73](../experiments/E73-whom-a-refusal-binds/README.md)). In six businesses that nobody had seen, 82.5% ([E75](../experiments/E75-six-that-nobody-has-seen/README.md)); against the line without it there is one pair only, so it is not known what it adds |
| **Who hears a no** | A session takes from the code every no that each person can meet, the client answers each one, *ours*, *should not be* or *never thought of it* (`noes.mjs`), and a session corrects | In tuning, the server that had fallen goes from 32.2% to 88.9% and the other four win nothing ([E74](../experiments/E74-who-hears-a-no/README.md)). About 0.12 dollars and 22 lines to read. In E75, 84.1% and no server under 75%: it lifts one of six by 6 points, two by 1 or 2, and the other three not at all |
| **Money from outside** | [`pieces/provider`](../bench/line/pieces/provider/README.md): signed notices, amounts and states of any payment provider are translated in one table | It reproduces the sample signatures that two providers publish. No real account has been connected. What it lacked was found only when it was tried with what real providers publish and not with invented ones ([Bre-B](../research/2026-12-breb/README.md)) |

### What was learned about the line on 2026-12-28

- **What fails is the order and not the build.** Of every 100 tests lost, 87 are lost in the four builds of the same order ([E72](../experiments/E72-how-much-is-chance/README.md)). In the lowest server one single refusal, put on people that it was not for, takes nearly everything.
- **Trials of four businesses see nothing under 6.9 points.** Several changes of the line were accepted or left out with less than that. From now on, six businesses or more, and a rule that does not ask for less than what can be seen.
- **The car line is the image of the part that already works.** [The study of industry](../research/2026-12-what-industry-solved/README.md) says that lean production is for repeating a known design, and that taking the order is product development: a tailor, and not a press. It proposes five changes. None has been measured, and the first to be tried is that a refusal without words of the client behind it is born as a switch that is off.

### What was learned on 2026-12-29

- **A refusal without words of the client is not wrong because of that.** Switched off, three tests of dangers were lost in two servers; left as they were and written down for the owner, none (E74). It is not the law that was proposed the day before.
- **Asking what is wrong in a list finds nothing, and asking for an answer to each line does.** The same client before the same 31 lines touched none of the four that held the server down, and then pointed at the four.
- **A session does what the gate measures and not what it is for.** Told that a page with everything at once is divided, it put twelve buttons that opened the same forms in the same place, and the gate opened. What is asked for has to be the thing itself, here a map of the pages before any screen.
- **More facts in the order do not lift the servers.** Four questions asked once for each list, thing and step brought 64% of what was missing, on paper ([E76](../experiments/E76-the-same-four-for-each-thing/README.md)). In servers they give 8.1 points in the six businesses that they were chosen looking at, and -0.4 in the nine others ([E77](../experiments/E77-asked-once-for-each-thing/README.md), [E78](../experiments/E78-five-that-did-not-choose/README.md)). What is chosen looking at some businesses is always tried in others.
- **A cause is not weighed where it was found.** People who press at the same time took 12 of 44 lost tests in ten servers. A piece that solves it, put in 24 others, gave back 3 ([E79](../experiments/E79-turns-that-a-program-puts-in/README.md)).
- **What decides the mean is the server that falls.** In nearly every trial one or two fall by 8 to 20 points, with the change or without it.
- **Who looks at pictures has to be asked what stops a person.** Asked for everything that is wrong, they said 166 things of an application that had just had 121 put right, and half were trifles or came of how the picture was taken. Asked for what would make somebody do the wrong thing, 66, and among them a vote and a payment for the wrong apartment.
- **A session that is given 196 things to put right does a part and does not say which.** The same as with the list of the client: each thing needs its number and its answer, and few at a time.
- **A check that finds nothing has to show that it can find.** The gate passed 120 pages as free of accessibility faults because the program that looks for them had not loaded. Now it says that it is blind, and it is tried on faults put there on purpose.
- **"Go through the order sentence by sentence" is not a check.** Two sessions were told so, neither said what it left, and 45 of 110 promises were not whole. The first form of the station that asks for proofs had the same hole: of 20 numbers, 7 were left without a word. What is not answered has to keep the gate closed.
- **A proof that writes the address of a screen hides that there is no way to get there.** 12 of the first 20 did it. Now a proof walks from the first page.
- **Many tests lost can be one fault.** In one laundry, 35 of the 40 tests lost come from one refusal that nobody had decided, and the exam needs it absent because it lives several days in one minute ([E81](../experiments/E81-the-noes-of-ten-servers/README.md)). Two things are proposed by the assistant: beside the tests lost, how many **causes** they have; and what an exam needs in order to walk is said in the annex that every arm receives.
- **What a session tries by hand gets better, and what it does not try stays as it was.** Of 62 promises tried, 38 were whole before and 55 after; of 19 that the money did not reach, 13 and 12 (E80).
- **A sentence of the order read alone can say the opposite of the order.** One promise that a later answer of the client contradicted became a proof, and a session broke a right vote to keep it. A list is read against the whole order before anybody builds from it.
- **A check that refuses has to be seen refusing what is wrong.** The model that judged the proofs refused 23 promises that could be compared, and 21 of them worked. It was looking at a picture taken after everything had been put back.
- **The client does not strike out a no that only goes beyond something vague that they said.** They do strike out the one that contradicts them. A list of noes used as an insurance did not raise the server that it was meant for (E81).

### What was learned on 2026-12-30

- **The same application was worth 83 for two people and 68 for two others** ([E82](../experiments/E82-what-was-left-and-what-nobody-promised/README.md#the-ruler-moved)). Beside something broken, what works is taken as whole; beside something good, they look finer. The difference that one person sees at one time can be trusted, the total cannot. A goal in percent needs a fixed list of what is looked at.
- **With a closed list the ruler stops moving** ([E83](../experiments/E83-a-ruler-that-does-not-move/README.md)). What is looked at in each promise is written once, from the order, and each thing is yes or no. Two examiners who did not know of each other gave the same application 39 of 55, with the same answer in 155 things of 155. It measures only what was promised: the serious faults that nobody promised need a list of their own.
- **The session and the gate have to try in the same conditions** ([E84](../experiments/E84-what-nobody-promised-as-a-table/README.md)). Ten things that were done were thrown away because the session had the database at hand when it tried them, and the gate had not. And a gate that takes any reason for not doing something gets reasons: 33 of 76, and 31 of them were only work.
- **Eleven things put right can be four** ([E84](../experiments/E84-what-nobody-promised-as-a-table/README.md#counted-by-causes)). One way in that is missing makes six looks fail. A result over a closed list is said by looks and by causes.
- **An open request to find what is wrong does not find what matters.** It has now been seen three times: in the order, in the pictures and in the application. What works is a list where each thing has its number and has to be answered.
- **The person who fits in no box is forgotten in all of them.** 6 of the 28 promises that are not whole are the tenant, who is neither owner nor resident for the application.
- **A check that looks before must not touch what is tried afterwards.** The eyes of the gate cancelled the visits that the proofs were going to look for, and three sessions paid for it.
- **A model that says "I do not see it" about a picture does not add anything to a proof that runs.** 83% and 84%. Out of the line.
- **Most of what the line gives is not of the line** ([E86](../experiments/E86-three-ways-to-one-application/README.md)). The same agent with the order, the finished pieces and the gate, in one sitting, gives 75 and 78 of 100 where alone it gives 39 and the line 88. The seven stations from the server to the finish come out below it for twice the money. What the line adds is the table of what can go wrong and the second pass, and it adds it in money. It is one application.
- **A heap goes through the gate whole or not at all, and that throws away finished work** ([E85](../experiments/E85-what-was-left-comes-back/README.md)). Four heaps and 32 things in two trials, for one or two promises in each. The heaps that pass keep 35 of 40.
- **A closed list gives the same number to other people on another day**: 46 and 47 of 57 with two examiners, 46 and 45 with two others.

### What was learned on 2026-12-31

- **A gate that runs the builder's own proofs holds nothing** ([E87](../experiments/E87-the-table-inside-the-kit/README.md)). A version that was not let go until every thing of the table had a proof went from 19 things proved to 56, and two examiners saw one and two looks more of 60. Thirty-two of its 34 proofs try less than the thing says: they check less, or they go to the server when the thing is about a screen. A proof that does what was asked was seen every time, 9 of 9. Who proves cannot be who builds.
- **The number a version gives of itself is not a result.** 19, 40 and 56 things proved came out as 51, 63 and 52 of 100.
- **On a business that nothing here had seen, the kit gives 48 of 100**, 40 in ordinary use, against 75 and 78 on the business that its pieces grew up with (another list, of what goes wrong only). The table handed to the same agent does not move it; a conductor that deals it out adds 15 points and six serious things of its own.
- **The server does it and nobody can reach it**: nine looks of 60 in the kit. The requests of the kit ask for the rule and do not ask who presses what to use it.
- **Dealing out wears down**: from the fifth heap the agent wrote "left, with a reason" for 35 of 45 things, and 44 of the 45 reasons were work not done. Each heap does all the earlier proofs again, and four sessions ran out of their hour.
- **The checks need a database of their own.** On the one that 56 proofs had used there was no machine left to rent, the checks failed there and nowhere else, and twelve sessions looked for a fault that the application did not have. The gate said what failed and not after what.
- **A judge that cannot see the code is worth what the builder's proofs were worth, and costs a third of the time** ([E88](../experiments/E88-who-proves-is-not-who-builds/README.md)): 63 and 62 of 100 against 63, in 167 minutes against 512, with two serious things of its own against six. In the line it takes the place of the proofs. It does not close the distance.
- **What gives the points is taking the table heap by heap**, 15 to 18 over the kit. Who looks afterwards does not change them: of the twelve looks won, the judge had ended on yes in three.
- **The judge sees what it is asked** (three mistakes in thirty yes, none in fourteen no), **and what the table asks is not what a person looks at**: its answer was the examiners' in 8 of 19 looks. A list of things written for a builder is not a list of looks.
- **Correcting is dear**: 11 of 37 no came back yes for 0.63 dollars, and 9 of 14 things that ended as no inside were yes to a person. The money is better spent on the heaps not reached.
- **The order's promises, listed and dealt out, are yes at once (39 of 40) and add nothing** by a person's eyes.
- **A conductor must ask again for what was not answered.** Nine things of one heap were built and nobody looked.
- **More of the table is not more points** ([E89](../experiments/E89-the-whole-table-once/README.md)): 95 things built give what 60 gave. The points of this table are in its first six heaps, and the sum made in E88 (70 to 75) was wrong.
- **With Haiku the line ends near 65 by any road**: five builds by a conductor, of five ways, between 57 and 67, from a kit at 42 to 48. The cheapest road gives the same: heaps and gate, nobody trying, nothing going back.
- **The judge inside does not earn its place by these numbers.** Twice it has not moved the points, and after its yes a look is yes 10 times of 18, after its no 6 times of 14. It stays as an option, not as the default.
- **What every way leaves is the thing with a part missing**: 7 in the kit, 9 or 10 after any way of building, while what is absent goes from 9 to 2. Thirteen looks have never been a yes in eleven examinations.
- **Two builds of one way can be 7 to 10 points apart.** One build says little about a way; the level is read from several.
- **What the line lacked was somebody who uses the application and says what is missing** ([E90](../experiments/E90-a-round-with-the-client/README.md)). One round of it took the application from 63 and 60 of 100 to 82 and 82, for 33 cents and 23 minutes of Haiku. Told in a sentence what part is missing, Haiku finishes it four times of five; the table, the proofs and the judge never carried that sentence.
- **The strong model's place is at the end of the line, looking, before it is at the bench, building.** Half an hour of it between two passes of the cheap operator gave 18 to 22 points. It works from the order and from use, not from a list of things, and when it says a thing is done the examiners see it 20 times of 24.
- **A change can be asked without breaking the rest**: thirty things asked, no look lost, one serious thing added and five put right.
- **What somebody names gets put right, and what nobody names stays**, looks and serious things of money alike. The quality of what is handed over is the quality of who looks.
- **A round with the same client gives once** ([E91](../experiments/E91-a-second-round/README.md)): 18 to 22 points the first time and none the second. The client goes on to things the list does not look at, and what it asked for and saw done is, in seven looks, less than the order says.
- **The line ends where its inspector ends.** One who uses the application as its owner does not read the order sentence by sentence. That is another inspector, and it has not been tried.
- **Two inspectors, for two things** ([E93](../experiments/E93-an-inspector-who-reads-the-order/README.md)). The one who uses the application as its owner finds what stops the work and money that is lost (18 to 22 points, five serious things put right a round). The one who reads the order sentence by sentence finds the part of a sentence that is missing (5 points from 82, where the owner sitting again gave none). Same builder, same request, same number of things: what changed was who looked.
- **Money that nobody names stays**: seven serious things of it are in every version of the first application from 82 to 88. No inspector yet follows each peso.
- **The form held on a second application** ([E92](../experiments/E92-the-form-on-another-application/README.md)): another kind of business, from nothing, a new list and new examiners. Kit 40 to 42, heaps 65, client's round 73 to 75, reader's round 92 to 93, no look lost, 2.77 dollars of the cheap operator. On this one the reader of the order gave more than the client (18 points against 8 to 10); on the first it was the other way. The order of their worth is of the application; that both are needed is not.
- **The heaps build the rules and the inspectors build the use** (E92): after the heaps, what happens when things go wrong is at 87 of 100 and ordinary use at 43. The two rounds carry the use to 90. The line leans on who looks more than on its pieces, and the kit still owes screens.
- **At 92 of 100 there is still money that nobody named** (E92): two serious things of money and one of permissions in the last version, none asked by any inspector, and five things broken by the rounds that the list answers yes to. A list of looks is not a guard for money, and neither is the gate.
- **A third inspector, who follows the money** ([E94](../experiments/E94-an-inspector-who-follows-the-money/README.md)): it keeps its own account beside the application's and plays the bank. 30 things in 18 minutes, 13 of them money lost, invented or doubled, in a version at 92 of 100. A list of money written from the order alone goes from 63 to 90 for 33 cents. It did not try two faults of money that were on the screens: no single inspector is the guard.
- **The line keeps its word** ([E95](../experiments/E95-the-line-keeps-its-word/README.md)). The request tells a builder that somebody else goes on with what it leaves, and the plain conductor did not: it marked everything built. Counted from the builders' own notes, 18 of 79 things of an order and 9 of 30 of a round were left so. The conductor now reads what each builder says and gives the rest once more at the end. Nine cents built eight of nine.
- **A builder's word is a signal and not a fact**: of things written as done, about one in seven was not there for who had asked; of things written as left, a third were. The conductor uses the word to deal again, never to count.
- **The inspection has not closed** (E95): after three inspectors, two more examiners find 10 distinct serious things in the last version, 4 of money and 4 of permissions, and share 2 of them. What is known is about half of what the sharing points to. The form makes an application for an ordinary day; it does not yet make one to be trusted with money.
- **Where the serious things come from** ([E96](../experiments/E96-a-ledger-and-who-may-in-the-kit/README.md), a reading of everything found in the second application): 60 faults of money and 25 of who sees or does what. In the code, what is owed is computed in 7 places and summed again in 4, a payment is undone in 4 different ways, and 48 refusals are written by hand. The kit had no piece for money nor for who may, so each builder wrote them from nothing. In the one part of the money that did come as a finished piece, the notices of the bank, no fault was found. Two pieces were written for it, a ledger and who may, and E96 tries them.
- **A piece that builders are only told about is used by halves** (E96, the first application built twice). With the ledger in the kit, a new list of money goes from 33 and 23 of 100 to 50 and 40, for the same dollars, and no look fails by the piece. The builders call it in 22 of 26 addresses of money and in 19 of them also keep amounts by their own hand: a table of payments of their own, 9 columns of money, two books that can differ. They copied what the piece did not give (an account by thing, who paid and how, what is left of a payment). The gate, which asks the ledger whether it adds up, never closed for it: the sums of the ledger were always right, and the second book is outside what it asks. The piece for who may was never imported; the builders went on with the lists of roles of the entry piece. A piece is used when it gives all that the work needs and a station refuses the work done beside it.

## The platform and the order

On 2026-12-24 the owner corrected the first version of this page (translated from Spanish): "behind it, does not every client want the same? Webhooks, endpoints, interface, experience, good accessibility, good gestures, that it stays up to date, that it follows the latest trends, that it is not vulnerable, encryption: it is the same." The page spoke only of the rules, which are what changes. A car is first a platform.

| Layer | Holds | Who decides it | In each application |
| --- | --- | --- | --- |
| **The platform** | Calls, events with signature and repetition, sessions and permissions, encryption, bad data, accessibility, gestures, copies, updates, logs | The factory, once. The client is never asked | The same, by version |
| **The order** | Records and their names, prices, times, limits, who may do what, the look | The client | Different |

Three things follow:

- **The platform is where writing from scratch is most absurd, and there is a sign that it is also where agents fail.** In [E21](../experiments/E21-building-an-unseen-business/README.md) most of the 12 services that failed did so by a zero byte in a text, which has nothing to do with any business.
- **What is common is not asked, and what is asked is the order.** Questions to the client are few and dear. None goes to something that the platform decides.
- **Up to date and the latest trend are not the same thing.** An update of security goes to everyone at once. A change of fashion is a new look that the client chooses, because a sealed part that changes every month stops being a verified part.

**How much is it?** In seven servers that Haiku wrote from scratch, 42% of the lines would be the same in any business, 50% are a common mechanism with the names and figures of this one, and 8% are really of the client ([E29, stage 0b](../experiments/E29-idea-to-application/README.md#4-results)). It is a share of lines, not of difficulty, and it has no screens.

**How large is a part?** Smaller than a flow. In 576 flows of 48 kinds of business, whole flows do not run out: 381 and 420 types, and the last businesses still add 6 each ([E29, stage 0d](../experiments/E29-idea-to-application/README.md#4-results)). A catalog of finished bookings, collections and refunds is not the way. A factory does not keep finished cars for each customer: it keeps engines, brakes and screws. The mechanisms almost run out: the last 12 kinds of business add 3 or 4 between them all. But they are 91 in one count and 105 in the other, and some 70 are needed for 80% of the flows ([stage 0e](../experiments/E29-idea-to-application/README.md#4-results)). So the factory grows family by family, and no small first version serves everybody.

## The machines

A machine is a program. The same order gives the same result, and it costs no tokens.

| Machine | What it does | Made from |
| --- | --- | --- |
| **The engine** | Runs any service from its order: records, states, rules, calendars, money, permissions, repeated calls, events, files, notices. Sealed: nobody edits it in a project | PostgreSQL for what a database guarantees better than any code (constraints, exclusion of overlaps, row security, transactions) and one binary in Go or Rust |
| **The press** | Turns the order into tables, constraints, calls and permissions, and refuses an order that contradicts itself | Our own. It is a compiler |
| **The paint shop** | Turns the order and the chosen look into screens, from finished and accessible components | An open-source component set, to be chosen by numbers |
| **The doors** | From the same order, every action gets its doors: screen, call, chat, voice, and a door for other agents (MCP, an open protocol). One permission and one record for all | Our own, on open protocols |
| **The box** | One command that starts everything from nothing, with certificates, copies and restore | Containers and an open-source web server |
| **The gauge** | Tries the finished service: every rule of the order, bad data, calls at the same moment, one user after the data of another | It exists in part: `bench/gauge-lab/kit` |
| **The recall** | Knows which part and version is in each application, and changes it when a fault is found | Versions pinned in the order |

**When the order asks for something that no machine does,** there are two ways out, in this sequence: a *slot*, one small pure function with its own gauge and no access to the network or the database, and if that is not enough, the line stops there and says so. Every slot is counted. A slot that repeats in several businesses is a machine that is missing.

### Agents and conversation as a way in

The owner's view, on 2026-12-24 (translated from Spanish and shortened): by 2027 to 2030 agents will run all software, and interfaces will become chats, chat terminals and voice, so the factory has to think of it now. It is a forecast and nothing here proves it. The design does not need it to be right, and gains if it is:

- **An action is described once, in the order,** with who may do it, its limits and what it changes. The doors are made from it. If tomorrow everything is voice, a door changes and the application does not.
- **An agent is one more user, with less trust.** It has its own identity, acts for somebody, with limits of amount, of number and of kind of action. Above them it proposes and a person confirms. Everything it does is recorded, and what can be undone can be undone.
- **The limits are kept by the engine and not by the instructions of the agent.** An agent can be deceived by a text that it reads. The engine does not read it.
- **Counter-proposal of the assistant: not everything becomes a chat.** To ask for something and to do it, speaking is faster. To compare twenty products, to review a list or to confirm a payment, seeing is better. The conversation should be able to show a screen made for that moment, from the same finished components.

**Free to speak, limited to act.** The owner added the same day (translated from Spanish and shortened): when an agent is prompted it must not be tied up with restrictions, because then it answers like a machine with fixed answers, and what is wanted is a natural conversation. The way to have both is to put each limit where it belongs:

| What | Where it lives | Example, an agent that collects debts on WhatsApp |
| --- | --- | --- |
| How it speaks | A short prompt: who it is, what it wants to get, in what tone. No scripts and no lists of forbidden phrases | It listens, asks what happened, looks for a way out |
| What is true | Read from the engine at that moment, never written in the prompt | How much is owed, since when, which plans exist for this person |
| What it can do | A few actions of the engine, each with its limits | It can offer only the plans that the engine gives, and only the engine writes the agreement |
| When and to whom it can write | The engine: sending is an action too | Hours, number of messages, a person who asked not to be contacted |
| When it needs a person | It asks for one, or the engine stops | A discount over the limit, a threat, a person in trouble |

One hole stays open and is said: the engine does not control what the agent **says**. It can promise in words something that the engine will not do. That is why what binds (an amount, a date, an agreement) reaches the person as a card made by the engine and not as a phrase of the agent, and why conversations are sampled by an inspector. Whether a prompt full of prohibitions really makes the conversation worse, and how many false promises the free one makes, is to be measured with both side by side.

To measure when there is an engine: the same ten tasks by screen, by chat and by an agent that acts alone. Finished tasks, wrong actions, time and cost, and how many forbidden actions get through when the agent is deceived on purpose. That last number has to be 0.

## The operators

The rule: **the more expensive the worker, the farther from the line.** What a toolmaker does is paid once and used in every application. What an operator does is paid in each one.

| Post | Who | Does | Does not |
| --- | --- | --- | --- |
| Client | The person with the idea | Says what they want, answers, chooses the look by seeing it, approves the order | Read code |
| Order taker | Haiku. [E28](../experiments/E28-larger-model/README.md) shows that Sonnet guesses little more; whether it asks better is not measured | Talks with the client and fills in the order | Write code |
| Fitter | Sonnet | Writes a slot when the order needs one | Touch a machine or a gauge |
| Toolmaker | Opus and a person | Designs and repairs the machines, outside the line | Work on a client's application |
| Inspector | Another agent than the maker, and a person for what touches money or access | Admits each version of a machine, tries to break into it | Correct what they inspect |
| Head of the line | A person | Reads the stops, decides what becomes a machine | |

Which model does each post is a guess until it is measured. The model is an adapter: Claude Code or Codex today, a local one if it passes the same gauge.

## The stations

| # | Station | Goes in | Comes out | Worker | Gauge |
| --- | --- | --- | --- | --- | --- |
| 1 | Conversation | An idea | Answers in everyday words | Order taker | None sees what nobody asked. It is the known hole |
| 2 | Order | Answers | One sheet that a person can read and a machine can run | Order taker, client | The press accepts it, and every answer is in it |
| 3 | Look | The order | One of three looks, seen on the client's own screens | Client | Contrast, text size, narrow screen |
| 4 | Press | The order | Database, calls, permissions | Machine | The gauge |
| 5 | Slots | What no machine does | Small functions, usually none | Fitter | Its own cases |
| 6 | Paint shop | The order and the look | Screens | Machine | A browser does each task from beginning to end |
| 7 | Box | All of it | An application that starts with one command | Machine | Started from nothing, restarted, restored |
| 8 | Handover | The application | A short tour, and the way to ask for a change | Order taker | The tour is walked by a browser |

A change goes back to station 2 and never to the code: the order changes and the machines run again. It is also the answer to the text that gets old ([E27](../experiments/E27-old-text/README.md)): the order cannot get old, because the application is made from it.

## What we take from the industry

| Practice | Here | Source |
| --- | --- | --- |
| Interchangeable parts and the go/no-go gauge | The order fits any machine of the same version, with no filing | [Manufacturing, 1](../research/2026-11-abstractions/manufacturing.md#1-gono-go-gauges-and-interchangeable-parts) |
| Poka-yoke: the mistake does not fit | An order that contradicts itself does not go through the press | [3](../research/2026-11-abstractions/manufacturing.md#3-poka-yoke-mistake-proofing) |
| Jidoka and andon: stop and call | A station that fails stops, says what is missing, and the rest goes on | [4](../research/2026-11-abstractions/manufacturing.md#4-jidoka-andon-and-removing-a-defective-unit-without-stopping-the-flow) |
| Rolled yield: the product of the stations | Eight stations at 95% give 66%. Fewer stations with a model, better yield | [5](../research/2026-11-abstractions/manufacturing.md#5-first-pass-yield-and-rolled-throughput-yield) |
| Stabilize by hand, then automate | GM and Tesla automated too soon. A business is made by hand through the stations before a machine is built | [Industries](../research/2026-12-industries/README.md) |
| Steady volume before the plant | Katerra built plants without orders. Few machines, chosen by how many businesses need them | [Industries](../research/2026-12-industries/README.md) |

## Security, said exactly

Nothing is impossible to break into, and OpenFabric must not promise it. What can be promised and measured:

- **Few doors.** One engine that is inspected hard, in place of new code in each application.
- **Rules in the database** where possible, so that a mistake above it does not open them.
- **An attacker as a gauge.** An agent that did not make the machine tries to get in, and its findings are published with the version.
- **Recall.** A shared engine is also a shared fault. The time from a fault to every application corrected is a number to publish.

## What would prove this design wrong

| If | Then |
| --- | --- |
| The rules of ordinary businesses do not fit in a small number of machines | There is no engine to build. It is the first thing to test: stage 0 of [E29](../experiments/E29-idea-to-application/README.md) |
| They fit, but an agent fills in the order badly | The order language is wrong, or the post needs a larger model |
| The application comes out correct, but at more cost than from scratch with a gauge | The factory has to earn its place by security, changes and recall, and those have to be measured |
| Clients want what always falls outside the machines | It is a workshop with good tools. It is said |
