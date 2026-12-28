# E67: nine squares for each action, asked before building

**Not taken: from 57.9% to 69.0%, 11.1 points and above in five of six, but two servers lost 11 and 9 tests that passed, and the limit was 5.** What brings down most servers, with the sheet or without it, is a refusal that nobody needed.

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
| Thesis | None: it chooses a station of the line |
| Scope | Claude Code with Haiku, Next.js, servers without screens. Four businesses that the line has not seen: library, lockers, garage and canteen |
| Proposed by | The assistant, on 2026-12-28. The owner has not confirmed it |
| Dates | 2026-12-28 |

## 1. Question

In [E66](../E66-what-we-decided/README.md), of 80 tests that failed after correcting, about 38 were points that nobody had asked about and 34 came from one requirement that the workshop had proposed in the talk. If the client is asked before building, action by action, what the order does not say, how much of that comes back?

## 2. What is tried

| Arm | What it is |
| --- | --- |
| `talk` | The talk with the client and the build, as in E65 and E66 |
| `sheet` | From the same talk: [`sheet.mjs`](../../bench/line/sheet.mjs) and the build |

The sheet has four steps, all with Haiku without tools:

1. It lists what is done in the business, 20 actions at most.
2. For each one it goes through nine squares: who, when, how much, before, again, money, undo, alone and seen. In each it puts the words of the order that answer it, or a question.
3. It joins the questions in one sheet of 80 at most.
4. The client answers by number, in 25 words at most. The answers go into the order as the last word. What the client had never thought about is listed apart, and nobody can be turned away for it, even if the order asks for it.

Nothing is corrected after building in either arm. Six pairs: one talk in library and lockers, and two in canteen and garage, which are the first two by the alphabet.

## 3. How it was tuned

On the four talks of E66, which are used up and prove nothing. Three versions, about 1.3 dollars:

| Server | `talk` in E66 | First version | Third version |
| --- | --- | --- | --- |
| Theatre 1 | 43 of 86 | 18 | 77 |
| Theatre 2 | 74 | 77 | not built |
| Campsite 1 | 66 | 72 | not built |
| Campsite 2 | 61 | 69 | 80 |

- The first version asked for the sheet in one go. It came out with 18 to 43 questions, mostly about what was already written. In theatre 1 the client said yes again to the requirement that nobody needed, and the server got much worse.
- The second one brought the nine squares. Two readers counted the rules that the order says plainly: from 61 to 93 of 148.
- The third one raised the limit from 60 questions to 80 and set apart what the client never thought about.

Only the two worst were built with the third version, so part of that rise is luck that comes back to its place.

## 4. Controls

| Risk | What is done |
| --- | --- |
| The material is at fault | Each business is built once from an order that says everything and has to pass 95% |
| The new exams are at fault | The hazards of canteen, garage and lockers are new. Each has to pass a sound server, twice and in reverse, and see every planted fault |
| The machine | A session in which something is killed for lack of memory is done again, whatever its result. Nothing starts with less than 2.5 GB free or from 2.75 dollars on |
| They are not wholly new | The four were used before to try questions, builds and gauges. Nothing in the talk, the sheet or the build was tuned with them |

## 5. Rule, fixed now

Rules and hazards together, each server with its share.

1. **The station is taken** if `sheet` is above `talk` by 8 points or more in the mean of the six pairs, above in at least 5 of them, and none loses more than 5 of the tests that passed.
2. **The goal**, 90%, is said apart: reached or not by the mean of `sheet`.
3. 3 dollars at most, with the controls and without the tuning.
4. How many questions each client had to answer is told together with the result: it is the price of this station.

**What the assistant expects:** `talk` 68%, `sheet` 82%. The first yes, the goal no. It has been too optimistic nearly every time.

## 6. Results

All in [`data/marks.csv`](data/marks.csv). No command was killed for lack of memory in any of the sixteen sessions that count.

**The controls pass.** From an order that says everything: library 105 of 106, lockers 82 of 83, garage 107 of 107 and canteen 87 of 89.

| Pair | `talk` | `sheet` | Difference | Won | Lost | Questions answered |
| --- | --- | --- | --- | --- | --- | --- |
| Library 1 | 79.2% | 70.8% | -8.5 | 2 | 11 | 63 of 77 |
| Lockers 1 | 43.4% | 79.5% | 36.1 | 31 | 1 | 66 of 80 |
| Canteen 1 | 77.5% | 82.0% | 4.5 | 13 | 9 | 52 of 79 |
| Canteen 2 | 75.3% | 80.9% | 5.6 | 9 | 4 | 67 of 80 |
| Garage 1 | 60.7% | 86.9% | 26.2 | 28 | 0 | 50 of 78 |
| Garage 2 | 11.2% | 14.0% | 2.8 | 3 | 0 | 69 of 80 |
| **Mean** | **57.9%** | **69.0%** | **11.1** | 86 | 25 | 367 of 474 |

By the rule of section 5:

1. **Not taken.** The size is enough (11.1 where 8 were asked for) and so is the number of pairs (5 of 6). Library 1 and canteen 1 lose 11 and 9 of the tests that passed, and 5 was the limit.
2. **The goal of 90% is not reached**, in the mean or in any pair.
3. 2.91 dollars, controls included.
4. The client had 79 questions to answer in each talk and answered 61. That is a lot for a person.

The assistant expected 68%, 82% and a yes. It was wrong on the three.

## 7. Where the rest is lost

Two readers, apart from who wrote this, looked for the root of the 187 tests that fail in the six servers with the sheet. They read the code and ran nothing, so these counts are approximate.

| Where | Tests | What it is |
| --- | --- | --- |
| **A refusal that nobody needed** | 123, in four of the six servers | 91 in garage 2: a limit that the order puts on some people was put on others too. 20 in library and canteen: the client, when asked, answered with a rule harder than their own. 10 in library: the workshop proposed it in the talk. 2 in lockers: the builder's |
| The rest | 64 | Mostly points that neither the talk nor the sheet raised, one or a few tests each |

- **Garage 2 has two walls, one behind the other.** The second is a field of time whose detail the technical annex does not say, and the client described it more coarsely than the exam sends it. That is partly the material's fault. It is in both arms, so it makes the difference smaller and not larger. Without garage 2 the means are 67.2% and 80.0%; that figure was looked at afterwards and decides nothing.
- **Of the 24 tests lost in library and canteen, 13 come from an answer of the sheet and 11 from chance:** the text is the same and the second build decided otherwise. The one lost in lockers is chance too.
- **Asking hardens the rules.** A question such as "can they do it if...?" invites a no. It is the same root as theatre 1 in E66, now by another door.

## 8. What comes next

Proposed by the assistant on 2026-12-28: that no refusal goes into the build without having been seen as a case. Before building, each refusal of the order, whoever put it there, is read back to the client as somebody who is turned away, with who it does not apply to, and what they do not confirm is taken out. The order then carries the closed list. It has to be tried in businesses that are not these four.

## 9. Limits

- Six pairs, four businesses, one model, and a client who is a model too. A person may answer 79 questions better, worse, or not at all.
- One build in each arm. The 12 tests lost by chance show how much two builds of the same text differ.
- The hazards of lockers include one that an older server of rules, which passed as sound, does not meet; it was written into the exam before any arm was built.
- The talk alone gave 57.9% here, 70.9% in E66 and 67.7% in E65. The businesses are not the same, so the three means cannot be put side by side.

## 10. Correction of 2026-12-28, after the report

Part of what section 7 calls a refusal that nobody needed is a fault of the instrument. The client is a model, and it says yes to rules that its own file does not have. Two readers went through its answers in three of these pairs, against that file:

| Text | Answers | Made up or against the file |
| --- | --- | --- |
| Talk, library 1, canteen 2 and garage 2 | About 220 | 32, of which 20 in canteen 2 |
| Sheet, the same three | 237 | 14 |

20 of the 48 tests that fail in library 1 and canteen 2 hang from two of those answers in the sheet. The owner of a real business can also say yes too easily, but does not usually make up a rule while reading. So these figures, and those of E65 and E66 with the same client, are probably lower than with somebody who knows their business. How much lower is not known. The verdict does not change. The next trial puts what the client says side by side with its file before it is heard, in every arm.

## 11. Second correction of 2026-12-28

**One point of garage was not said plainly in what its client knows**: when something is counted in what is owed. The complete brief says it, and its author, who has read both again, confirms that the client's file did not. 14 tests of its exam depend on it. They all fail in three of the four servers of garage, and 3 of them in the fourth, `sheet` of garage 1. A reader puts that one down to how its builder decided, and not to a question of the sheet.

So 11 of the 28 tests that the sheet wins in garage 1 are probably chance. Without them the mean difference would be 9.4 points and not 11.1. The verdict, not taken, does not change. The file says it from now on. The control did not see it because it is built from another text, the order that says everything, in which the same sentence could be read well by who already knew.
