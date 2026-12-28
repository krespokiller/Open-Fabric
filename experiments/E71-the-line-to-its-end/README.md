# E71: the line to its end

**Not decided yet: designed on 2026-12-28, before any session of this trial.**

| Field | Value |
| --- | --- |
| Status | `designed`, exploratory |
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
