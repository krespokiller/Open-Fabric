# E67: nine squares for each action, asked before building

**Not decided yet: designed on 2026-12-28, before any talk in these four businesses.**

| Field | Value |
| --- | --- |
| Status | `designed`, exploratory |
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
