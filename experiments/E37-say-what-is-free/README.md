# E37: does saying what will be free bring out the rules that nobody asked for?

**Not decided yet: designed on 2026-12-26, before it runs.**

| Field | Value |
| --- | --- |
| Status | `designed`, exploratory |
| Thesis | None: it chooses how the first station of the line works |
| Scope | Haiku as the one who takes the order and as the client, four businesses not used before in the interview |
| Proposed by | The assistant, on 2026-12-26. The owner has not confirmed it |
| Dates | 2026-12-26 |

## 1. Question

[E35](../E35-interview-inspector/README.md) could not say whether an inspector helps, because the simulated client left its part. [What was missing](../E36-correct-instead-of-remember/data/diagnosis.md) was read afterwards: what hurts are decisions of the business and figures of the trade, nearly always a how much, an until when, a who may not or a what is charged. People do not think of them when they are asked. They do when somebody says that there is no such rule.

## 2. Design

| Arm | What happens when the one who talks has nothing left to ask |
| --- | --- |
| `plain` | What was understood is read back, and what will be decided is said aloud |
| `inspect` | An inspector reads the talk and says what is open, twice at most, and it is asked. Then as `plain` |
| `deny` | It is read back briefly, and after that comes what will be free, because nobody spoke of a rule: "they can give them back at midnight". The client says what it would not allow. No more rounds |

- **Businesses:** campsite, theatre, lending and building. 144 rules. Before any talk, the agent that wrote the clients sorted them from the rules alone: 40 own of the business, 35 of the trade with its figure, 45 of common sense, 24 of the behaviour of the software.
- **In threes:** three talks of questions for each business, 12 in all. The three arms start from the same one, so luck in the first questions is the same for all. 36 orders.
- **The client repaired,** as E35 tells. Turns out of its part are counted and asked again. Before marking, every talk is searched for a client that is out of its part, and a talk with one is thrown out in the three arms and done again.
- One reader marks the nine orders of each business, mixed and without the name of the arm. A second one marks theatre and lending.

## 3. Rule, fixed now

It is measured on the 75 rules **own or of the trade**. The rest belongs to a house standard, which is another station.

- An arm is better than `plain` if it takes to the order at least 10 points more of them, more than `plain` in at least three of the four businesses, and if the rules said wrong, of all the 144, do not grow by more than 5 points.
- If only one is better, it is taken. If both are, `deny` is taken, unless `inspect` passes it by 5 points or more, because `deny` tires the client less.
- If neither is, the interview stays as it is, and the application itself, in the hands of the client, is the next place to look for what is missing.

**What the assistant expects:** `plain` 50%, `deny` 58%, `inspect` 62%. So `inspect` is taken by little. It has been wrong in its last three forecasts, always for expecting too much.

## 4. Limits known before

- The words of `deny` were changed once, after trying them on the bakery, which has no exam: the first ones made the workshop repeat in the negative what it knew already.
- The sorting of the rules by nature is of one reader.
- The client is a model: it reads everything and does not get tired.
