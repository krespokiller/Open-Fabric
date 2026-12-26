# E37: does saying what will be free bring out the rules that nobody asked for?

**No. Saying what will be free brings less, 68% of the rules that hurt against 73% of the plain interview. An inspector brings 78%, for twice the rounds, and the rule asked for 10 points more. The plain interview stays. With the client repaired it does better than was believed with what is of the business; what hardly ever gets to the order is how the software has to behave, 7%, and no client would say that.**

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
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

## 5. Results (2026-12-26)

Marks in [`data/marks.csv`](data/marks.csv), talks in [`data/talks.csv`](data/talks.csv), count in [`data/score.py`](data/score.py), written before any mark was seen.

| | `plain` | `inspect` | `deny` |
| --- | --- | --- | --- |
| **Own and trade, said whole** | **72.9%** | **78.2%** | **67.6%** |
| The same, absent | 20.4 | 11.1 | 22.7 |
| Building, campsite, lending, theatre | 72, 73, 77, 69 | 78, 69, 86, 77 | 60, 75, 73, 63 |
| Common sense | 43.0 | 53.3 | 45.2 |
| Behaviour of the software | 6.9 | 5.6 | 6.9 |
| All the rules, said wrong | 1.9 | 3.2 | 1.4 |
| Rounds of questions, mean | 7.8 | 16.7 | 7.8 |

- **By the rule, `plain` stays.** `inspect` brings 5.3 points more, in three businesses of four, and it asked for 10. `deny` brings 5.3 less.
- **Talk by talk,** `inspect` has more than its `plain` in 7 of 12 and less in 2. `deny` has more in 3 and less in 7.
- **The client kept its part** in the 36 talks: no turn had to be asked again.
- **Two readers agree** on whether the rule is there in 645 of 666, and all the 1,248 quotes that were checked are in the file of their name.
- The assistant expected 50, 62 and 58, and that `inspect` would be taken.

It cannot be said that repairing the client is what raised the interview: the businesses are others.

## 6. Deviations

- The disk of the machine filled up for some minutes while three readers were working, because of copies of another experiment. The six files of marks are complete and all their quotes check.

## 7. What changes

- **The interview of the line stays as it is,** with the client repaired. An inspector is kept as an option for a client with patience: it leaves half as much out of what hurts, and no other thing tried brought more.
- **Asking is not where the most is left to win.** Of what is missing, most is common sense and behaviour of the software. That belongs to a house standard, that every order carries without the client saying it. It is the next station to build, once the exams of [E34](../E34-first-whole-line/README.md) say which of those rules a builder gets wrong when nobody tells it.
