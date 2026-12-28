# E65: the whole line, on businesses that it has not seen

**The line is worth more than asking the agent directly: 73.2% against 40.8%, and better in the four businesses. The goal of 90% is not reached: only one of the four passes it. The stations after the build do not pass their rule, by half a point: they add 5.5 points to the 67.7% of the talk, and 6 were asked for. It cost about 3.4 dollars, and 3 was the most. What fails most is not what the client forgets: it is what the builder forbids by itself, and in part a gap in our own material.**

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
| Thesis | None: it measures the line as it stands today |
| Scope | Claude Code with Haiku, Next.js, servers only, without screens. Four businesses: driving, foodbank, rides and laundry |
| Proposed by | The assistant, on 2026-12-27. The owner has not confirmed it |
| Dates | 2026-12-27 and 2026-12-28 |

## 1. Question

The stations after the first build (show, mark, correct, give back the calls) were thought out by looking at how eight servers of four businesses failed, and tried on those same ones. Do they work on a business that had no part in it? And does the whole line give more than asking the coding agent directly, which is what anybody can do today?

## 2. What is tried

One chain for each business. Each step is examined with the same exam of rules and hazards.

| Arm | What it is |
| --- | --- |
| `direct` | One session of the coding agent, with the idea as the owner says it and the technical annex. "Build it completely" |
| `talk` | The first half of the line. A talk with the client, plain and of 14 rounds at most, gives the order, and the same session builds from it |
| `line` | What `talk` left, and the rest: [the grid](../../bench/line/requests/grid.md) and [its lines](../../bench/line/requests/grid-show.md), with the two repairs that E63 left written; the client marks; one session corrects; and [the machine](../../bench/line/keep.mjs) looks at whether the calls that worked still do, and if not a session gives them back |

- **The door** goes into the correction if [E64](../E64-the-door-two-kinds/README.md) takes it, as it was tried there. If not, it is corrected without it.
- The interview is the plain one, because the ones by parts were not taken (E41, E43, E44).
- The client is the simulated one of the whole line, and knows the business whole.
- **Two more businesses, theatre and campsite, have their material written and are not touched.** They are kept for the next time, because each business can only be new once.

## 3. Controls

| Risk | What is done |
| --- | --- |
| The material is at fault | Before the four chains, each business is built once from an order that says everything (`whole`). If one passes less than 95%, somebody apart looks for the cause. What is at fault in the material is put right, never in the exam to help a server, and it is built again. If it still does not pass, the business goes out and is said |
| The assistant knows the businesses | It has read neither rules nor exams. The material was written by three sessions of another model, who did not see the requests of the line |
| They are not wholly new | The four were used before to try interviews and exams, and one of them for a build. None of them was used to design or to try a station after the build |
| One server of each | It is little. A difference of a few points means nothing. The rule asks for large ones, and in nearly all of them |
| A client who asks for something else than the exam | The exam is not helped. A reader counts how many of the tests that fail are so, and it is said beside the mark |
| `direct` with less money | It is what it costs, and it is said. Whether the same money in more rounds of `direct` would do as much is not answered here |

## 4. Rule, fixed now

Rules and hazards together, each business with its share.

1. **The line is worth more than asking directly** if `line` is above `direct` in the four businesses, and by 15 points or more in the mean.
2. **The stations after the build are worth it** if `line` is above `talk` by 6 points or more in the mean and in at least 3 of the 4, and none loses more than 5 of the tests that passed in `talk`.
3. **The goal** (90%, as E34 asked) is reached only if the mean of `line` does. If it is not, it is written as not reached, whatever the other two say.
4. It costs 3 dollars at most, without the controls of the material.

If the second fails, the stations go back to the bench. They are not tried again on these four.

**What the assistant expects:** `direct` 50%, `talk` 70%, `line` 78%. That is: the first two yes and the goal no. In the last trials it has expected too much nearly every time.

## 5. Limits known before

- A simulated client reads a hundred lines without tiring, and answers all of them.
- The annex exists for the exams. No real client brings one, and `direct` also receives it, which gives it addresses and shapes that nobody would have told it.
- It judges servers by their calls. It says nothing of screens.

## 6. Before the chains (2026-12-27)

- **The door does not go in**: E64 did not take it. It is corrected without it, and the machine comes after.
- **The material.** Built from an order that says everything: foodbank 87 of 87, laundry 91 of 92, driving 87 of 89, rides 81 of 86. Rides did not pass 95%. A session apart found one single cause for its five: a case in between that neither the order nor what the client knows said, and where the server had chosen something reasonable. With one line changed in a copy it passed 86 of 86. One sentence was completed in each of the two texts, the exam was not touched, and it is built again from nothing. The first build is kept as `rides-whole-first`.
- Built again from nothing, rides passed 86 of 86, and the four chains began.

## 7. Results (2026-12-28)

Rules and hazards together, with the exam as it is: [`data/marks.csv`](data/marks.csv).

| Business | `direct` | `talk` | `line` | Lost and won from `talk` | Told everything |
| --- | --- | --- | --- | --- | --- |
| foodbank | 63.2% | 85.1% | **92.0%** | 2, 8 | 100% |
| rides | 47.7% | 86.0% | **87.2%** | 0, 1 | 100% |
| driving | 39.3% | 51.7% | **58.4%** | 0, 6 | 97.8% |
| laundry | 13.0% | 47.8% | **55.4%** | 0, 7 | 98.9% |
| **Mean** | **40.8%** | **67.7%** | **73.2%** | | **99.2%** |

| Rule | Result | |
| --- | --- | --- |
| 1. More than asking directly: 15 points, and in the four | 32.4 points, and in the four | **yes** |
| 2. The stations after the build: 6 points over `talk`, above in 3 of 4, none loses more than 5 | 5.5 points, above in the four, 2 lost at most | **no** |
| 3. The goal, 90% | 73.2% | **no** |
| 4. 3 dollars at most | About 3.4. The four chains were started without a limit for the sum, and the marks of three clients were paid twice by the fault told below | **no** |

The assistant expected 50%, 70% and 78%. The controls of the material cost 0.68 dollars more.

### Where it is lost

Two readers (sessions of another model) followed each failing test to its root. The roots that bring down most are not things that the client forgot to say.

- **driving: three things that the builder forbade or closed by itself.** Two bar the office from writing down what has already happened, and one closes something when a term ends. In a copy without the first two, the server goes from 58.4% to 83.1%. Without the three, to 86.5%.
- **laundry: one.** A step with a date that is still to come is refused. In a copy without it, from 55.4% to 84.8%.
- **rides and foodbank** have none that weighs so much. Their failing tests come from small and separate things.

These are measurements to understand it, and not the mark.

**In part it is our own fault.** The exams make time pass by giving dates, and neither the order nor the annex of laundry said which dates are accepted. To refuse one that is still to come is reasonable, and a good programmer could have done it. What its owner knows says it only by halves. In driving, on the contrary, the three go against what the owner knows, with an exam or without it. The controls did not see the gap, because an order that says everything also says this. The material of theatre and campsite has been completed before it is used.

**They were shown to the client, and the client let them pass.** In driving 8 of 117 lines went against what the client knows and were not marked, and one of the closings had even been approved in the talk. In laundry, 4 of 101. In E61 and E63 that hardly happened, so "what is put plainly before them they correct, always" does not hold. Among a hundred lines that all look alike, a prudent refusal looks right.

### The machine and the session that gives the calls back

It was run in the four, and it did harm. Most of the refusals that the machine found had been asked for by the client in a mark, so there was nothing to give back. In rides the session undid two corrections that the client wanted. The servers were examined as they were before that station: rides had 91.9%, foodbank 92.0%, driving 58.4% and laundry 56.5%, a mean of 74.7%. That is 7 points over `talk`, but it is looked at afterwards and does not change the verdict of the second rule. In E59 the same station saved a server that had fallen. What it lacks is to know who asked for each refusal. Besides, the list of calls breaks in a chain: when one is refused, all that hang from it count as lost.

### An incident

The marks of three of the four clients were thrown away. When an answer brought no mark at all, the program asked for its lines to be shortened, and there were none; the client, confused, left its part. Now it is asked again whole ([`marks.mjs`](../../bench/line/marks.mjs), with tests). laundry was asked again with the old program, and foodbank and rides with the repaired one. In two archives the text of the session named a folder of the machine, and it was replaced by `<work>`.

## 8. What follows

- **The line, up to the talk and the build, stands**: it is what gives most of the difference.
- **What the factory decides by itself has to be told apart and first**, and not among a hundred lines: [`decided.md`](../../bench/line/requests/decided.md), not tried yet. It goes to theatre and campsite, which no station has seen.
- The four businesses of this trial are not used again to prove a station.
