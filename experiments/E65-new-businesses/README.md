# E65: the whole line, on businesses that it has not seen

**Not decided yet: designed on 2026-12-27, before it runs.**

| Field | Value |
| --- | --- |
| Status | `designed`, exploratory |
| Thesis | None: it measures the line as it stands today |
| Scope | Claude Code with Haiku, Next.js, servers only, without screens. Four businesses: driving, foodbank, rides and laundry |
| Proposed by | The assistant, on 2026-12-27. The owner has not confirmed it |
| Dates | 2026-12-27 |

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
