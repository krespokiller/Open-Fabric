# E87: the table inside the kit, on a business that nobody has seen

**Reported on 2026-12-31.** Line 1 met in points and lost by its serious things, lines 2 and 4 not met, lines 3 and 5 not decided. Designed on 2026-12-30, before the order of the new business was written and before anything was built.

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
| Thesis | None: it says which form the product takes after [E86](../E86-three-ways-to-one-application/README.md) |
| Scope | One large application with screens, of a business that the line, its pieces and its requests have never been tried on. Claude Code with Haiku |
| Proposed by | The assistant, design and rule. The owner asked on 2026-12-30 for a form between the line and the kit, "a kit with stations"; the trial and its numbers are the assistant's and are not confirmed |

## 1. Why

E86 left three things on one application that the line had been worked on three times:

1. One agent with the order, the finished pieces and the gate (the kit) gives 75 and 78 of 100 for 0.45 dollars, against 39 alone.
2. The seven stations from the server to the finish do not beat it.
3. The line ends 10 and 14 points above the kit, which is not decided, and seven of the eleven looks of that advantage were gained by two stations: the table of what can go wrong and the second pass over what was left.

So the form that is worth trying is the kit with those two stations on top of it. Two things are not known: whether they add anything on a business that nobody has seen, and whether somebody has to deal the work out to the agent or it is enough to hand it the table.

## 2. The three versions

A new business, written for this trial by somebody who builds nothing: a shop that rents out tools and small machinery for construction. A model that knows only what that person knows talks with the door that a person uses (`person.mjs`), and the door writes the order. The same order, the pieces as they are today and the same model in the three.

| Version | What is done |
| --- | --- |
| **Kit** | `direct.mjs --way kit`, as in E86: one agent, the order, the pieces, the gate with two mends, and "read again what I asked for" twice |
| **Kit and the table, dealt out** | From what the kit left. `make.mjs --have … --table --until table`: the table is made from the order, the things go to sessions in heaps of six with the gate after each, and what is left or not kept comes back once |
| **Kit and the table, handed whole** | From what the kit left. `direct.mjs --way kit-table`: the same table, whole, to one agent, with the gate and its proofs after each session, and "read the table again" twice |

The two with the table start from the same application, so what differs between them and the kit is only what was added. Each may spend 1.75 dollars on top of the kit.

**The line is not run.** By the decision map, the line of E86 that was not decided goes to a business that nobody has seen. The assistant departs from that here and says so: the whole line takes about twelve hours, and its first seven stations came out below the kit. The line of E86 stays not decided as it was written.

One thing was changed in the line after E85 and is in the dealt-out version: when the only thing that keeps the gate closed after two mends is promises that are not kept, their proofs are put aside and the rest of the heap is kept, where before the six were thrown away.

## 3. How it is judged

As in E86, with one difference. A closed list of looks, each with yes or no, written once from the order by somebody who sees no application. **The list of E86 was only of what has to hold when things go wrong, and this one has two halves of the same size**: the ordinary use (each person does what the order says that they do), and what has to hold when things go wrong (money, who gets in, who may do what, what other systems say). The rule is over the whole list, and the result is also given for each half. Added on 2026-12-30 before the order was written and before anything was built. Two examiners who have seen nothing of this, each with their own copies of the three versions under names drawn by lot, try every look in all of them. What is serious and is not in the list is written apart and counted by version, and the noes are grouped by causes by somebody who does not build the line.

## 4. Rule, fixed now

On the looks that both examiners could try in the versions that are compared, in points of 100, with **both examiners**:

| Line of the rule | It is met if | What it would mean |
| --- | --- | --- |
| 1. The table, dealt out | dealt out − kit ≥ 10 | The two stations add to the kit on a business that nobody has seen |
| 2. The table, handed whole | handed whole − kit ≥ 10 | The table adds without anybody who deals it out |
| 3. Who deals it out | dealt out − handed whole ≥ 10 | Somebody has to conduct the agent through the table |

Within 5 points of its number, or with the examiners on both sides of it, a line is **not decided**. A version that wins a line and has more serious things apart than the one it wins against does not win it.

What the assistant will recommend after each outcome, written now:

| What comes out | Recommendation |
| --- | --- |
| 1 and 2 met, 3 not met | The product is the kit and the table, handed to the person's agent. No conductor |
| 1 met, 2 not met | The product is the kit with a conductor for the table: a program of the kit that runs the person's own agent, heap by heap |
| 1 not met and 2 not met | The table does not add to the kit on a new business. The product is the kit alone, and the advantage of E86 was of an application worked on three times |
| Something not decided | It is said as it is, with what each version cost, and it is tried once more at most |

It is also said, for each version, how far it is from what could be given to a business: 90 of 100 and nothing serious of money or of who may do what.

**What the assistant expects:** kit 70, dealt out 82, handed whole 76. That is: line 1 met, line 2 not decided, line 3 not decided.

## 5. Limits known beforehand

- One business and one build of each. Between two builds of the same way there are about 4 points ([E72](../E72-how-much-is-chance/README.md)).
- The client is a model, and the person who wrote what it knows is another. A real person says less and changes their mind.
- The pieces of today have three that no whole application has used yet (how people get in, what is tried again, the day and the minus sign). The three versions carry them alike.
- The money of the table is a limit and not a measure of what it needs: a version that runs out is judged as it is.
- Whoever wrote the rule knows E86.

## Before anything was built (2026-12-30)

- **The order**: the model that plays the client and the door talked for 5 rounds, and the client answered 30 of the 40 questions that were left. 3,103 words, 0.09 dollars for both.
- **The list**: 60 looks, written from that order by somebody who opened nothing else. 30 of the ordinary use; 30 of what has to hold when things go wrong (14 of money, 7 of what other systems say, 6 of who may do what, 3 of who gets in). 39 are marked as serious. 45 are by the words of the order and 15 by what any owner would ask. The two halves are mixed in one list, and the examiners are not told which is which.
- The names of the versions and the order in which each examiner tries them were drawn by lot.

## While it was built (2026-12-31, before any examination)

Written before the examiners start, with the third version still being built. Nothing here is a result of the rule.

| Version | Sessions | Minutes | Dollars | How it ended |
| --- | --- | --- | --- | --- |
| Kit | 5 | 76 | 0.52 | The gate stayed closed after the first session and its two mends (the last reason: it did not build), and opened after each of the two "read again" |
| Handed whole, on top of the kit | 6 | 25 | 0.27 | Of the 95 things of the table, 19 have a proof that the gate takes. The gate stayed closed at the end only by promises that nobody tried |
| Dealt out, on top of the kit | running | | | After two heaps of ten: 14 kept, 6 left with a reason |

- **The table**: 33 things of the order crossed with what can go wrong give 113 boxes, and 95 of them are things to try. It cost 0.07 dollars.
- **The agent that was handed the whole table worked on it for about five minutes and said it was done.** It spent 0.27 of the 1.75 dollars that it could spend, and it left no thing written down as left with a reason. The gate told it twice which promises nobody had tried, and it did not try them. This is the first thing seen of line 3 of the rule, and it is not a result: what the examiners find in the application is what counts.
- **The dealt-out version takes about half an hour for each heap of ten things**, so its ten heaps are five hours or more, and at about 0.19 dollars a heap it will reach its 1.75 dollars before the last heap. It is judged as it is when it stops, as the limits say.
- **One session of the kit failed once when it started**, with no message, and started well the second time with the same command. The cause is not known. Its minutes and its cost are not in the table, because the session did nothing.
- The kit left the messages to clients (SMS, WhatsApp) not made, and says so in its own notes; and its clients get in with their cellphone number alone, which it wrote down as the most important risk to decide.
- The list that the examiners get has no mark of which half a look belongs to, nor of which are serious: those two marks are kept apart for the count.
- Unit tests of the harness at this head: 370 tests, 354 pass, 0 fail, 16 skipped.

## A fourth version, added on 2026-12-31 before any examination

Added by the assistant, with the dealt-out version still being built and no examiner started. It is said here so that nobody takes it for part of the design of the day before.

**Why.** The agent that was handed the whole table was asked nine times at most (three sessions, and two mends after each), did a little each time, and left 76 of the 95 things untried with 1.48 of its 1.75 dollars unspent. That is not yet an answer to "does somebody have to deal the work out": it may be that the agent only needs a gate that does not let go. In the product that would be a stop inside the kit that the person's agent cannot pass, and not a program that conducts it. The dealt-out version, on its side, has shown what dealing costs: each heap runs all the proofs of the heaps before it, and the third heap took two sessions that ran out of their hour.

| Version | What is done |
| --- | --- |
| **Handed whole, and the gate does not let go** | It goes on from where the handed-whole version stopped, with `direct.mjs --way kit-table --insist`: the gate is run again and the agent is told what it says, again and again, until the gate opens or the 1.75 dollars of the version are spent. What the handed-whole version spent counts in those 1.75 |

The handed-whole version stays as it is and is examined as it is. The fourth one is another copy that goes on from it.

Two lines more of the rule, with the same numbers and the same band as the other three:

| Line of the rule | It is met if | What it would mean |
| --- | --- | --- |
| 4. The gate that does not let go | not let go − kit ≥ 10 | The table adds to the kit with nobody who deals it out, if the gate insists |
| 5. Dealing against insisting | dealt out − not let go ≥ 10 | Dealing the work out gives more than a gate that insists |

What the assistant will recommend, written now, on top of the table above:

| What comes out | Recommendation |
| --- | --- |
| 4 met, 5 not met | The product is the kit with the table and a gate that the person's agent cannot pass until it opens. No conductor |
| 4 met and 5 met | The conductor gives more than the gate. Both are counted with what each cost in hours and dollars before one is chosen |
| 4 not met, 1 met | Insisting is not enough: the conductor is what adds |
| 4 not met, 1 not met | As in the table above: the product is the kit alone |

**What the assistant expects:** not let go 80. The gate can be opened by writing that a thing is left, with a reason, and the agent may open it that way for most of the table; if it does, that is what is reported.

A limit of this version: each time the gate says no, the agent that goes on is a new session that reads what was left, and in the product it would be the same session. And it was thought of after seeing how the handed-whole version was built, though before seeing how any version does with the examiners.

The examiners get four versions. The fourth name of each and its place among the others were drawn by lot.

**Corrected the same day, before any examination: what the gate says when it insists.** The first session of the fourth version lasted a minute and a half and changed nothing. It had been given the request that is used when the gate finds something broken ("make it fail as the gate did, and correct the cause"); it ran the four steps of the gate, saw them pass, and said, rightly, that nothing failed and that what was missing was work that it had not been asked for. That was the request and not the agent, and it is also what the handed-whole version got in its last two mends. The fourth version was stopped and started again from the same point with one change: when all that keeps the gate closed is numbers of the table, the agent is told so and is asked for that work (`requests/direct/table-gate.md` and the same "read the table again"). The two sessions that were thrown away took three minutes and about 0.02 dollars, and are not counted in its money. The handed-whole version is not run again: it is examined as it was built, with the request that it had.

## How the fourth version ended, and a fault of the gate that it met (2026-12-31, before any examination)

The fourth version ended when its money did: 36 sessions, 265 minutes and US$1.62, counting the six sessions of the handed-whole version that it starts from (25 minutes, US$0.27). Of the 95 things of the table, 56 have a proof that the gate takes and 39 have none; two more are written as left with a reason.

| Stretch | Sessions | Minutes | US$ | Things with a proof |
| --- | --- | --- | --- | --- |
| Handed whole, where it starts | 6 | 25 | 0.27 | 19 |
| The gate insists, sessions 3 to 20 | 18 | 167 | 0.84 | 19 → 56 |
| The gate insists, sessions 21 to 32 | 12 | 73 | 0.51 | 56 → 56 |

**The last twelve sessions added nothing, and the cause was the gate, not the agent.** The gate did the proofs on a new database and then ran the application's own checks on that same database. With 56 proofs done, that database had no machine left to rent, 14 of the 35 checks failed there, and the gate reported "the checks fail after the proofs" without saying that the proofs had been done first on that database. Each session ran the checks on a new database, saw them pass, looked for the cause in clocks, time zones and old servers, changed nothing and said so. They were right: on a database of its own the same project passes its checks (seen on 2026-12-31 with the corrected gate, on a copy of the final project; one proof of the 56 was not kept in that run and had been in the version's last gate).

The gate is corrected from now on: the checks run on a database of their own with the sample data and nothing else. The fourth version is examined as it was built, with those twelve sessions lost, and so what the rule says of it is the least that insisting gives at this money: US$0.51 of the US$1.35 that insisting spent went to a fault of the instrument. If lines 4 or 5 turn on that, it is said, and the version may be the one that is tried once more.

## How the dealt-out version ended (2026-12-31, before any examination)

It ended when its money did too: 21 sessions, 512 minutes and US$1.64, on top of the kit that both it and the other two start from (5 sessions, 76 minutes, US$0.52) and of the table (US$0.07). The sessions of the four versions are in [`data/sessions.csv`](data/sessions.csv).

| Heap | Things | Kept, with a proof the gate takes | Left with a reason | What happened |
| --- | --- | --- | --- | --- |
| 1 | 10 | 5 | 5 | |
| 2 | 10 | 9 | 1 | |
| 3 | 10 | 10 | 0 | Two sessions ran out of their hour before a third ended it |
| 4 | 10 | 6 | 4 | Its mend ran out of its hour |
| 5 | 10 | 3 | 7 | |
| 6 | 10 | 5 | 5 | |
| 7 | 10 | 1 | 9 | |
| 8 | 10 | 0 | 10 | |
| 9 | 10 | 0 | 0 | The gate did not open after two mends: nothing of the heap was taken (three sessions, 50 minutes, US$0.19) |
| 10 | 5 | 1 | 4 | |
| All | 95 | 40 | 45 | 10 not kept |

- **From the fifth heap on the agent wrote "left, with a reason" for most of what it was given**: 35 of the 45 things of heaps 5 to 8 and 10, against 10 of the 40 of heaps 1 to 4. A reader with no stake (a session that sees the reasons and not the application) called 44 of the 45 reasons work that was not done, and one a matter for the owner. The conductor sends those back once, in heaps of six; the money ended in the first of them, which is not in the version that is examined.
- **Four sessions ran out of their hour.** Each heap does again every proof that came before, and with thirty or more proofs that takes most of a session.
- **Things with a proof, by version, as built:** kit 0 (it has no table), handed whole 19, dealt out 40, not let go 56. This is what each version says of itself to its own gate. What the rule counts is what the two examiners see.

| Version | Sessions | Minutes | US$ | Each on top of the kit |
| --- | --- | --- | --- | --- |
| Kit alone | 5 | 76 | 0.52 | |
| Handed whole | 6 | 25 | 0.27 | yes |
| Dealt out by a conductor | 21 | 512 | 1.64 | yes, and the table |
| Handed whole, and the gate does not let go | 36 | 265 | 1.62 | yes, and the table; it counts the six of handed whole |

The version that is examined is the one the conductor held when the money ended: the project after the tenth heap, whose gate was open.

## Report (2026-12-31)

Two examiners who did not know which version was which answered the 60 looks in the four versions. None was left untried. They gave the same answer in 238 of 240; the two that differ are one look, in two versions. The answers are in [`data/looks.csv`](data/looks.csv).

| Version | Yes of 60, examiner one | Examiner two | Points of 100 | In ordinary use (30) | When things go wrong (30) | US$ with the kit and the table | Minutes with the kit |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Kit alone | 29 | 29 | 48 and 48 | 12 and 12 | 17 and 17 | 0.52 | 76 |
| Handed whole | 30 | 31 | 50 and 52 | 12 and 12 | 18 and 19 | 0.86 | 101 |
| Handed whole, and the gate does not let go | 31 | 32 | 52 and 53 | 12 and 12 | 19 and 20 | 2.21 | 341 |
| Dealt out by a conductor | 38 | 38 | 63 and 63 | 14 and 14 | 24 and 24 | 2.23 | 588 |

**By the rule:**

| Line | Asked | Seen | Result |
| --- | --- | --- | --- |
| 1. Dealt out − kit | 10 | 15 and 15 | Met in points. **It does not win**: the rule says that a winner with more serious things apart does not, and it has 16 against 14, six of them its own (below) |
| 2. Handed whole − kit | 10 | 2 and 3 | Not met |
| 3. Dealt out − handed whole | 10 | 13 and 12 | Not decided, inside the band of 5 |
| 4. Not let go − kit | 10 | 3 and 5 | Not met. The second examiner is exactly at the edge of the band; the count written beforehand takes the band as less than 5 |
| 5. Dealt out − not let go | 10 | 12 and 10 | Not decided |

**How far each is from "90 of 100 and nothing serious of money or of who may do what":** 42, 39, 37 and 27 points, and 11, 11, 12 and 13 serious things of those two kinds outside the list. None is near.

**What the assistant expected and what came:** kit 70, came 48. Dealt out 82, came 63. Handed whole 76, came 51. Not let go 80, came 52. All four expectations were wrong by 19 to 28 points and in the same direction.

### Why each "no"

A reader with no stake read both examiners' reasons and the code, and put each of the 112 answers of no (32 looks) in one class ([`data/causes.csv`](data/causes.csv)). It read and did not run, so the classes are one reader's judgement; it marked six cells as arguable.

| Version | Not built | Built and wrong | The server does it and the person has no screen for it | Built in part | The examiners differ | All |
| --- | --- | --- | --- | --- | --- | --- |
| Kit alone | 8 | 7 | 9 | 7 | 0 | 31 |
| Handed whole | 8 | 5 | 9 | 7 | 1 | 30 |
| Not let go | 5 | 5 | 9 | 9 | 1 | 29 |
| Dealt out | 3 | 3 | 4 | 12 | 0 | 22 |

- **Nine looks fail in three versions for the same cause: the server does the thing and no person can do it or see it on a screen.** The kit left them so, and neither the table handed whole nor the gate that insists moved one of the nine. The conductor moved five.
- The table does not hold everything the list looks at: 15 of the 60 looks have no thing of the 95 that asks for the same.

### What a version's own proofs are worth

This is what E87 found that it was not looking for. For the 45 looks that have a thing in the table, the same reader looked at what each version had done with that thing ([`data/proofs.csv`](data/proofs.csv)).

| What the version has for the thing | Handed whole: looks, and seen by both examiners | Not let go | Dealt out |
| --- | --- | --- | --- |
| A proof that does what the look does | 2, seen 2 | 2, seen 2 | 5, seen 5 |
| A proof that tries less than the look asks | 9, seen 4 | 32, seen 13 | 13, seen 7 |
| Left, with a reason | 0 | 0 | 16, seen 8 |
| Nothing | 34, seen 11 | 11, seen 3 | 11, seen 5 |

- **A proof that does what is asked was seen every time: 9 of 9.** There are nine in three versions.
- **A proof that tries less is worth little more than no proof**: 24 seen of 54, against 19 of 56 with nothing.
- **The gate that does not let go was opened with proofs that try less.** The version went from 19 things with a proof to 56, and the examiners saw one and two looks more. Of the 34 looks for which it has a proof, 32 have one that tries less: 20 check less than the thing says, 10 go straight to the server when the thing is about a screen, 2 try another thing. Nineteen of those 32 looks fail. Six proof files, the same in the version it starts from, prove something else than the thing whose number they carry.
- **So the twelve sessions that the gate's fault took from that version do not explain its result.** More sessions were adding proofs of this kind. Line 4 is not tried again.
- **In the dealt-out version, a thing left with a reason was seen as often as one with a proof that tries less** (8 of 16 and 7 of 13): what is left is often there, and what is "proved" is often not.
- The gate cannot tell one kind of proof from the other. It runs what the builder wrote and takes a pass. The count that every version gives of itself, and that this record gave while they were built (19, 40, 56), says nothing of what a person sees.

### Serious things outside the list

The reader joined what the two examiners wrote apart into 22 distinct things ([`data/apart.csv`](data/apart.csv)): 16 of money, 2 of who may do what, 4 of another kind. Thirteen were found by both examiners.

| Version | Money | Who may do what | Other | All | Only in this version |
| --- | --- | --- | --- | --- | --- |
| Kit alone | 10 | 1 | 3 | 14 | 0 |
| Handed whole | 10 | 1 | 3 | 14 | 0 |
| Not let go | 11 | 1 | 3 | 15 | 1, of money |
| Dealt out | 11 | 2 | 3 | 16 | 6: 4 of money, 1 of who may do what, 1 other |

Nine are in the four versions: they come with the kit. The dealt-out version adds six of its own, one of them a way to take money from a client without being anybody in the application; one of the six covers the same ground as a look that the version already fails. It built more, and more of what it built is wrong: that is what the rule's last clause was written for.

### What each point cost

| Version | Points over the kit | US$ over the kit | Minutes over the kit | US$ a point |
| --- | --- | --- | --- | --- |
| Handed whole | 2 and 3 | 0.34 | 25 | 0.10 to 0.20 |
| Not let go | 3 and 5 | 1.69 | 265 | 0.34 to 0.51 |
| Dealt out | 15 and 15 | 1.71 | 512 | 0.11 |

### What it says, and what it does not

1. **On a business that nothing here had seen, the kit gives 48 of 100**, and 40 in ordinary use. In E86, on a business whose pieces and requests had been worked on for weeks and with a list of what goes wrong only, it gave 75 and 78. The two are not the same measure, and the distance between them is the size of what the kit does not carry to a new business.
2. **Handing the table to the person's agent adds nothing that can be told from chance** (2 and 3 points; two builds of the same thing differ by about 4, E72), with or without a gate that insists.
3. **The conductor adds 15 points (nine looks, seven of them in what goes wrong), and adds faults of its own.** By the rule it does not win.
4. **No version is near something that can be handed to a business**, and ordinary use is where all are lowest: 40 to 47 of 100.
5. **A gate that runs the builder's own proofs holds nothing.** It is the finding with the widest reach: it touches E82 to E85 and the gate of every version here.

It is one application, built once by each way, by Haiku with about two dollars. The reader's classes are one reader's. The fourth version was added after seeing how the second was built. The two lines not decided are not tried again: with the last clause of the rule and what was found about the proofs, a second number between the same versions would change no recommendation. That is the assistant's decision, taken as the owner asked on 2026-12-28 for trials, and not confirmed.

### What follows (proposed by the assistant, not confirmed)

The tables written beforehand give "the conductor is what adds" (line 1 met, lines 2 and 4 not met), and the rule's last clause takes the win away. Read together with the finding about the proofs:

1. **Who proves is not who builds.** The list of looks written from the order by somebody who sees no application is the only judge here that the versions could not satisfy with less; two examiners agree on it in 238 of 240. The next trial puts that judge inside: the looks are written from the order before anything is built, an examiner that is not the builder tries them on the screens, and the builder gets back only which ones were no, never the looks. Measured against the same kit and the same conductor, with a second list that the inside examiner never sees.
2. **The kit owes screens.** Nine looks fail because the server does the thing and nobody can reach it. That is a fault of the kit's requests and is corrected there, not in an application.
3. **Nothing is built as product on the table handed whole or on the gate that insists.**
