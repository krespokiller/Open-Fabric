# E86: three ways to one application

**Reported: two lines of the rule are met and one is not decided.** The order, the pieces and the gate take the agent from 39 to 75 and 78 of 100, for 16 cents more. The line reaches 88, which is 10 and 14 points over the kit: on the side of the line, and inside the band where the rule says that it is not decided. Designed on 2026-12-30, before the two new versions were built and before anybody had answered the list for any of the three.

| Field | Value |
| --- | --- |
| Status | `reported`. Lines 1 and 3 of the rule met, line 2 not decided. One application: see the limits |
| Thesis | T28, the full line: an agent builds an application better through the line than when it is asked directly |
| Scope | One large application with screens, the second one of the line (collections, E84 and E85). Claude Code with Haiku in the three ways |
| Proposed by | The assistant, design and rule. The owner asked on 2026-12-30 to go faster and to end in something that a decision can be taken from; the numbers of the rule are the assistant's and are not confirmed |

## 1. Why

The line has been compared with asking the agent directly only on servers without screens, of businesses that it had not seen: 73.2% against 40.8%, and the talk alone already gave 67.7% ([E65](../E65-new-businesses/README.md)). Since then eleven stations were added and tried one by one on two large applications, and none of those trials says what the owner needs to know to decide:

1. Does the line beat asking the agent directly, on an application of real size with screens?
2. Do the stations pay for themselves, or is it enough to give the person's own agent what the line knows: the order, the finished pieces and the gate?

The second is the form that the owner decided for the product on 2026-11-16: the developer's agent is the assembler. The line that conducts its own sessions came later, as research.

## 2. The three ways

The same person, the same idea, the same model, the same machine and the same tools in every session (`session.mjs`).

| Way | What the agent receives | Who looks at what comes out |
| --- | --- | --- |
| **Alone** (`direct.mjs --way alone`) | The idea as the person said it, 228 words, and an empty Next.js project | Nobody. At the end, if it does not start on a new database, the person says so once |
| **Kit** (`direct.mjs --way kit`) | The order that the door wrote from the talk with the person, 2,837 words, and the project with the finished pieces in it, as the line had them when it began this application (commit 362161f) | The gate of the line after each session, with its eyes and two mends |
| **Line** | The same order and the same pieces, through the stations: server, what is left, screens, finish, the table of what can go wrong (E84) and what was left comes back (E85) | The gate after each station |

In *alone* and *kit* one agent does everything, and the person says twice, with the same words in both, "read again everything that I asked for and finish what is missing". A session that runs out of money or time hands over to a fresh one, as in the line. Each of the two may spend 3 dollars.

The line is not run again: its version is the one that E85 ends with, whatever E85 says of itself. It was chosen before either E85 or this trial had an answer.

*Alone* is told the same facts of the installation as the others (the database, the port, how messages go out), because without them nobody could examine it. It is told nothing of what the line knows about how to build.

## 3. How it is judged

The closed list of E84, written from the order by somebody who saw no application: 59 looks, each with yes or no. Two examiners who have not seen any of this, each with their own copies of the versions under names drawn by lot, try every look in all of them, one right after the other. It is the same sitting as the examination of E85, so that the line is seen by the same eyes and on the same day as the other two.

The list comes from the order, and *alone* never saw the order. That is not a fault of the measure: what the person wants and did not say at first is exactly what the door is for. But it mixes two things, so somebody who sees no result marks, before the examination, which looks can be answered from the idea alone. The result is given on the whole list and on those.

What is serious and is not in the list (money, somebody who sees or does what is not theirs) is written apart by each examiner and counted by version. As since E84, the result is also said by causes.

## 4. Rule, fixed now

On the looks that both examiners could try in the versions that are compared, in points of 100, and it has to hold **with both examiners**:

| Line of the rule | It is met if | What it would mean |
| --- | --- | --- |
| 1. The line against asking directly | line − alone ≥ 15 | On a large application the line gives more than what a person gets today |
| 2. The stations | line − kit ≥ 10 | Conducting the sessions adds to giving the agent the order, the pieces and the gate |
| 3. The kit against asking directly | kit − alone ≥ 15 | The order, the pieces and the gate are worth having by themselves |

A difference that is within 5 points of its number, or that one examiner gives and the other does not, is **not decided**, and that line is tried again on a business that the line has not seen. A version that wins a line and has more serious things apart than the one it wins against does not win it.

What follows from each outcome is in the [decision map](../../docs/decisions.md#what-e86-decides-proposed-2026-12-30), written at the same time.

**What the assistant expects:** alone 35, kit 62, line 84. That is: lines 1 and 3 met, line 2 met.

## 5. Limits known beforehand

- **One application, and one that the line has seen.** The agent piece and the provider piece were made with this kind of business in mind, and the table and the coming back were tried on this same application. A business that nobody has seen would be cleaner and takes about three times as long; it is what a line that is not decided goes to.
- **59 looks.** Between two versions that are equally good, a difference of about 9 points happens by chance alone one time in three. That is why the numbers are 15 and 10 and there is a band of 5.
- **The line had more money and more time**: about 5 dollars and 12 hours in all its runs, against 3 dollars at most. The cost and the minutes of each way are reported, and what each point cost.
- **The kit was written for this trial.** Its request is the one of the server station with the paragraph of the pieces, and nobody had tried it before. If it does badly it may be the request.
- The gate that the kit goes through is the one of today, which is a little stricter than the one that the line went through on its first day.
- Who wrote the rule knows how the line version did in E84 with other examiners: 46 and 47 of 57.

## Added before the examination (2026-12-30)

- Somebody who saw no version and no answer marked each of the 59 looks: **34 can be answered from the idea alone, and 25 need something that only the order says.** The file is kept with the hidden list. The result will be given on the 59 and on the 34.
- The two new versions are built. *Alone*: 3 sessions, 26 minutes, 0.29 dollars; it builds, takes its data and starts. *Kit*: 6 sessions, 56 minutes, 0.45 dollars; the gate stayed closed after the first session and its two mends, and opened after the second and the third. Neither came near its 3 dollars: each agent said that it had finished.
- **How they are installed for the examination**, the same for all: an empty database, the sample data of each one, a mailbox that receives what they send by SMS and WhatsApp, and the secrets that each one says that it reads. Each version has its own page that tells the examiner who its people are and how its messages and payments are tried. Nothing that a version leaves at its default is changed.
- **One thing cannot be made equal.** In the line version a payment provider is data that the owner writes on a screen, so two pretend providers were connected to it. The kit version knows three real providers by name and the alone version one of its own; the real ones cannot be reached from the machine. A look that needs a charge from one of them is marked as not tried in that version, and leaves the comparison. That favours the kit version, and how many looks it is will be said.

## Added before the examination: where the line's advantage comes from (2026-12-30)

Written while the line version was at its last gate and before any examiner had started.

The owner asked the same day whether the answer could be neither the line nor the kit but something between them: "a factory of stations of kits", or "a kit with stations". The assistant proposes to read the result for that too, with a count fixed now:

- **The looks of the advantage** are those that both examiners answer yes in the line version and no in the kit version.
- Each one is placed by where it was first right in the line, with the answers that E84 and this sitting already hold: right before the table (the stations from server to finish), gained by the table (E84), or gained when what was left came back (E85).
- With fewer than 6 such looks nothing is read from where they fall.
- If half or more were gained by the table or by the coming back, the advantage belongs to stations that can be handed over as they are: a list of what can go wrong, tried against the running application, and a second pass over what was left. Then the form to try next is **the kit with those stations inside it**, conducted by the person's own agent and held by the gate, not by a conductor of the line.
- If two thirds or more were already right before the table, the advantage is of building in several sessions with a gate between them, and the form to try next is the kit cut in the same few steps.

That next trial, whichever it is, is on a business that the line has not seen. Raised by the owner as a question; the count, the two readings and the next trial are the assistant's proposal.

## Report (2026-12-30)

**What the door, the pieces and the gate give is decided; what the stations add is not.** With both examiners, on the 59 looks, all of them tried in every version ([`data/looks.csv`](data/looks.csv)):

| Way | Examiner one | Examiner two | Sessions | Minutes | Dollars |
| --- | --- | --- | --- | --- | --- |
| Alone | 23 of 59 (39.0) | 23 of 59 (39.0) | 3 | 26 | 0.29 |
| Kit | 44 of 59 (74.6) | 46 of 59 (78.0) | 6 | 56 | 0.45 |
| Line, as E85 ends | 52 of 59 (88.1) | 52 of 59 (88.1) | 44 | 747 | 4.48 |

| Line of the rule | Asked | Examiner one | Examiner two | |
| --- | --- | --- | --- | --- |
| 1. Line − alone | 15 | 49.2 | 49.2 | **met** |
| 2. Line − kit | 10 | 13.6 | 10.2 | **not decided**: both reach 10 and both are within 5 of it |
| 3. Kit − alone | 15 | 35.6 | 39.0 | **met** |

On the 34 looks that can be answered from the idea alone the three lines come out the same: alone 19 and 18, kit 27 and 27, line 31 and 31. That is 35.3 and 38.2 points for line 1, 11.8 and 11.8 for line 2, 23.5 and 26.5 for line 3. So the distance to *alone* is not only that it never saw the order: on what the idea itself says, it gets a little over half.

The examiners agree in 59 of 59 looks for the line version, 57 for the kit and 57 for alone. No look was left without trying in any version, so the inequality of the providers that was feared took nothing out of the comparison.

What the assistant expected was alone 35, kit 62, line 84. Alone and the line came out 4 points above; **the kit came out 13 to 16 above**, and that is what moves line 2 from met to not decided.

### Look by look

| | Examiner one | Examiner two |
| --- | --- | --- |
| Line yes and kit no | 12 | 11 |
| Kit yes and line no | 4 | 5 |
| That split or a wider one, by chance alone | 8 in 100 | 21 in 100 |
| Kit yes and alone no | 24 | 26 |
| Alone yes and kit no | 3 | 3 |

### The line, part by part

The line version was made in three runs, and each was answered with the same list ([`data/ways.csv`](data/ways.csv)). The first row was answered by the examiners of E84 on another day, over the 57 looks that they could try; the others are of this sitting over the same 57.

| What had been run | Sessions | Minutes | Dollars | Yes of 57 |
| --- | --- | --- | --- | --- |
| The line from the server to the finish | 9 | 92 | 0.96 | 38 and 37 |
| **The kit** | 6 | 56 | 0.45 | **43 and 45** |
| The line and the table (the start of E85) | 24 | 327 | 2.34 | 46 and 45 |
| The line, the table and what was left coming back | 44 | 747 | 4.48 | 51 and 51 |

- **The stations from the server to the finish do not beat one agent with the same order, pieces and gate.** They cost twice as much and come out 5 to 8 looks below. It is across two sittings, and the version that both sittings answered differs by one and two looks between them.
- **The line with the table is level with the kit**: look by look, 7 against 4 with one examiner and 6 against 6 with the other, for five times the money and six times the minutes.
- What puts the line ahead is the table and the second pass, and they cost 3.52 of its 4.48 dollars and 655 of its 747 minutes.

### Where the advantage comes from, by the count fixed beforehand

Eleven looks are yes in the line and no in the kit with both examiners, so the count can be read.

| Where it was first right in the line | Looks |
| --- | --- |
| Before the table | 4 |
| Gained by the table | 3 |
| Gained when what was left came back | 4 |

Seven of eleven were gained by the table or by the coming back, which is half or more: **by the reading fixed beforehand, the advantage belongs to stations that can be handed over as they are, and the form to try next is the kit with those stations inside it.** In the other direction, four looks are yes in the kit and no in the line with both examiners.

### By causes, and what is serious

Grouped by somebody who does not build the line ([`data/causes.csv`](data/causes.csv), [`data/apart.csv`](data/apart.csv)):

| | Alone | Kit | Line |
| --- | --- | --- | --- |
| Looks with a no from somebody | 37 | 15 | 7 |
| Causes | 26 | 14 | 7 |
| of them: never built | 14 | 5 | 1 |
| of them: money | 4 | 3 | 1 |
| of them: somebody where they should not be | 5 | 1 | 1 |
| Serious things apart from the list | 14 | 10 | 7 |
| of them: money | 5 | 5 | 1 |
| of them: somebody where they should not be | 5 | 2 | 3 |

- No version that wins a line has more serious things apart than the one it wins against, so lines 1 and 3 stand.
- Of the 14 causes of the kit, 11 are right in the line; of the 7 of the line, 4 are right in the kit.
- **Money is where the kit and the line differ most**: 3 causes and 5 serious things against 1 and 1. The table of what can go wrong is a list of exactly that.
- **None of the three could be given to a business.** The best has 7 causes in the list and 7 serious things apart, one of them of money and three of somebody doing what is not theirs.

### What each point cost

| Step | Points of 100 | Dollars | Minutes |
| --- | --- | --- | --- |
| From alone to the kit | +36 to +39 | +0.16 | +30 |
| From the kit to the line | +10 to +14 | +4.03 | +691 |

The order that the kit and the line start from was written by the door in a talk with the person, which is not in these costs, and neither is what it cost to make the pieces.

### What it says, and what it does not

- **What thesis T28 says, station by station with a gauge against asking for it whole, is seen on this application**: 88 against 39. It is not a verdict: the thesis has no criterion set by the owner, and this is one exploratory build of each. And most of that distance is not of the stations. It is of the order, the pieces and the gate, which one agent can be given.
- Whether conducting the sessions adds to that is not decided. What is seen is that the first seven stations do not, and that the two last ones do, at a price.
- It is one application, and one that the line had been worked on three times. One build of each way: between two builds of the same way there are about 4 points ([E72](../E72-how-much-is-chance/README.md)). The kit and its request were tried here for the first time.
- The line had ten times the money. The kit stopped at 0.45 dollars because its agent said that it had finished, not because it ran out: nobody has seen what the kit gives with the money of the line.

### What follows

By the [decision map](../../docs/decisions.md#what-e86-decides-proposed-2026-12-30) written beforehand, line 2 goes to a business that the line has not seen, and nothing is built meanwhile on what hangs from it. With the reading by station, the assistant proposes that trial as three ways on that business: the kit as here, **the kit with the table and the second pass inside it**, run by the same agent and held by the gate, and the line. The owner has not confirmed it.

## Correction (2026-12-30): what the list is a list of

The report says "59 looks" and does not say of what. The list was written for E84, and it is only of **what has to hold when things do not go as they should**: money, who gets in, who may see or do what, and what other systems say. It has no look of the ordinary use of the application, of whether each person can do what the order says that they do.

So three sentences of the report say less than they seem to:

- The 39, the 75 and 78, and the 88 are of that kind of thing. How much of the ordinary order works in the kit version and in the alone version, nobody has measured.
- "Seven of the eleven looks of the advantage were gained by the table or by the coming back" is partly by construction: the table is a list of the same kind, made from the same order, though by somebody else and without seeing this one. On a list of ordinary use those two stations might add nothing.
- "The stations from the server to the finish do not beat the kit" holds for this kind of look. Those stations were made to get the order built, and this list does not look at that.

The rule and its three answers stand as they were written. [E87](../E87-the-table-inside-the-kit/README.md) has a list with the two halves.
