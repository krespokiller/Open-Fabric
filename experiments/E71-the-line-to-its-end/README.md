# E71: the line to its end

**Not taken: from 77.0% to 77.1%. The list of what was decided without asking, marked by the client and corrected, moves nearly nothing. The goal of 90% is not reached in the mean; four of the ten servers are over it.** Designed and reported on 2026-12-28.

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
| Thesis | None: it closes the first version of the line |
| Scope | Claude Code with Haiku, Next.js, servers without screens. Seven businesses, ten servers |
| Proposed by | The assistant, on 2026-12-28. The owner asked on that day not to get lost in the trials and to do it as it has to be done. The design and the rule are the assistant's |
| Dates | 2026-12-28 |

## 1. Question

[E68](../E68-a-client-who-does-not-invent/README.md) and [E69](../E69-ask-first-whom-it-binds/README.md) measured the line up to the first server that it builds. A person who receives an application sees what is not as in their business, and says so. If the line shows its owner what it decided without asking them, and corrects what they mark, where does it end?

## 2. Why this station

[E70](../E70-a-stronger-interviewer/README.md) left one finding: two servers fell to a quarter, each by one refusal. The first thing tried afterwards was to look for it on the paper, before building: [`whosaid.mjs`](../../bench/line/whosaid.mjs) lists the refusals of the order, looks for the words of the client behind each one, and asks them about the doubtful ones. It was tuned on six talks that were used up, for 1.51 dollars:

| Server | Before | After |
| --- | --- | --- |
| Gym, Sonnet asks | 41.2% | 38.8% |
| Vet, Sonnet asks | 25.6% | 84.4% |
| Vet 1 of E68 | 25.6% | 24.4% |
| Building, Sonnet asks | 93.1% | 74.7% |
| Florist, Sonnet asks | 72.3% | 68.7% |
| Daycare, Sonnet asks | 92.7% | 92.7% |

It lifts one of the three that had fallen, and it is left out. A reader found why. In vet 1 there is nothing to find on the paper: the order says the limits rightly and does not say that they do not bind the people of the house, because nobody spoke of it. In gym the refusal was on the list, and it was not asked. In building nothing of the station did the damage: the new build left something out by itself, which costs 17 tests.

So it has to be looked for in what was built and not in what was written, and without building again. That is what the list of [E66](../E66-what-we-decided/README.md) does. It was not taken there by 0.2 points, with a client who made rules up.

## 3. What is tried

From the ten servers of the arm `sheet` of E68 and E69, as they were left:

1. A session goes through the code and writes what it decides and the order does not say ([`decided.md`](../../bench/line/requests/decided.md)).
2. The client marks the lines that are not so, in 15 words each. What they mark is put side by side with what they know, as in the talk of E68 (`show.mjs --marks --remember`, which is new).
3. A session corrects ([`correct.md`](../../bench/line/requests/correct.md)).

Each server is compared with itself: building 1 and 2, vet 1 and 2, rides 1, foodbank 1, courier 1, daycare 1, florist 1 and gym 1. **Their mean is 77.0%.**

## 4. Controls

| Risk | What is done |
| --- | --- |
| The material is at fault | The seven businesses passed their control in E68 and E69 |
| The businesses are known | The readers of E68, E69 and E70 have looked at the fails of these servers, and what they said led to this station. Neither its request nor the request of the correction has changed since E66, before these servers existed. What is new is how the client is held to what they know |
| Gym's client | A sentence that led to a wrong supposition is made plain before this trial (see E70). The server of gym that is used here does not have that fault |
| Chance | Each server starts from its own code, so there is no second build. What a correction moves by chance stays inside |
| The machine | A session in which something is killed, or that runs out of disk, is done again, whatever its result |

## 5. Rule, fixed now

Rules and hazards together, each server with its share.

1. **The station closes the line** if the mean of the ten rises 4 points or more, at least 6 of them rise, and no more than 2 lose more than 3 points.
2. **The goal**, 90% in the mean, is said apart, and also how many servers reach it.
3. How many of the three that are under 70% (vet 1, rides 1 and florist 1) go over it.
4. 3 dollars at most. The whole cost of a server is set aside before it starts. If the money ends before, the finished ones count, with 6 of every 10 above and 2 of every 10 at most below.
5. **Whatever comes out, this is the last trial of the interview for now.** The first version of the line is closed with what has been taken until here, and it goes on to one of the ideas of the owner.

**What the assistant expects:** 83%, a yes, and the goal no.

## 6. Result

| Server | Lines shown | Marks | Before | After | Difference | Tests won | Tests lost |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Building 1 | 41 | 0 | 90.8% | 90.8% | +0.0 | 0 | 0 |
| Building 2 | 44 | 20 | 86.2% | 87.4% | +1.1 | 1 | 0 |
| Courier 1 | 28 | 10 | 81.0% | 81.0% | +0.0 | 1 | 1 |
| Daycare 1 | 40 | 9 | 95.1% | 95.1% | +0.0 | 0 | 0 |
| Florist 1 | 34 | 3 | 67.5% | 67.5% | +0.0 | 0 | 0 |
| Foodbank 1 | 24 | 18 | 94.3% | 90.8% | -3.4 | 0 | 3 |
| Gym 1 | 41 | 5 | 88.8% | 92.5% | +3.8 | 3 | 0 |
| Rides 1 | 33 | 8 | 66.3% | 67.4% | +1.2 | 3 | 2 |
| Vet 1 | 48 | 16 | 25.6% | 24.4% | -1.1 | 0 | 1 |
| Vet 2 | 43 | 3 | 74.4% | 74.4% | +0.0 | 0 | 0 |
| **Mean** | | | **77.0%** | **77.1%** | **+0.2** | | |

1. **It does not close the line.** 4 points were asked for and it gives 0.2. 3 servers rise and 6 were asked for. One loses more than 3 points, which was allowed.
2. **The goal is not reached.** Building 1, daycare, foodbank and gym are over 90%.
3. None of the three servers under 70% goes over it.
4. It cost 1.51 dollars, some 0.15 for each server, and 1.51 more the tuning of section 2.

The assistant expected 83% and a yes.

## 7. Where the fails are lost

A reader looked at six of the servers. They count 170 failing tests.

| What happened | Tests |
| --- | --- |
| The list has no line for it | 87, of which 67 are one root in vet 1 |
| It was shown, it goes against the business, and the client let it pass | 48 |
| It is in the order, so the list leaves it out, as it was told to | 30, of which 22 are one invented condition in rides 1 |
| The correction broke it | 3 |
| Marked and not corrected | 2 |
| Marked wrongly, or not said in the material | 0 |

- The 67 of vet 1 are a judgement: the order says some limits without saying whom they bind. Counted as something of the order, the second and third lines of the table change places with the first.
- **The three largest roots are the same one that E70 found**: a limit or a condition that stops somebody whom the client never wanted to stop. A line with a figure does not bring it out. The reader believes that this would: "this person tried this, at this moment, and was turned away. Is that right?", tried on the server and not read in the code. It has not been tried.
- In building 1 the client touched nothing in 41 lines, and 4 went against what they know. The model that plays the client answered with one "ok" for each part.
- Of the 7 tests lost, 3 come from a wrong mark in foodbank, 3 from corrections that went further than what was said, and one from the hour at which the exam ran, the reader believes.

## 8. What is closed with this

By the rule 5, the interview is not tried further for now. **The first version of the line is: the talk, the sheet of questions, and one session that builds, all with Haiku.** On ten servers of seven businesses that it had not seen, it gives 77.0%, for some 0.30 dollars each. Showing and correcting stays at hand for a real owner, and is not counted as a gain.

What all these trials have in common is a client played by a model. No person has gone through the line yet, and there is no place where one can come in. That is the next thing to build. Proposed by the assistant.

## Notes added later

**2026-12-28, from [E72](../E72-how-much-is-chance/README.md).** With ten servers a difference under 4.4 points cannot be told from chance if each is built anew. This one was 0.1, with each server compared with itself, where chance is smaller by an amount that nobody has measured. A gain of some points cannot be excluded. The verdict stays as it was written.
