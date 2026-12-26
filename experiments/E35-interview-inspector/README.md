# E35: does an inspector make the interview complete?

**It cannot be decided (corrected on 2026-12-26, see section 8): in at least four of the long talks the simulated client left its part, and what that adds or takes away is as large as the difference. As it was reported first: with an inspector the order holds 47% of the rules and without it 39%. The rule asked for 10 points more and it is 8.5, for more than twice the rounds of questions. Reading it again alone gives 44%.**

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory, corrected the same day |
| Thesis | None: it chooses how the first station of the line works |
| Scope | Haiku as the one who takes the order and as the client, four businesses |
| Proposed by | The assistant, on 2026-12-26. The owner has not confirmed it |
| Dates | 2026-12-26 |

## 1. Question

In [E34](../E34-first-whole-line/README.md) a talk of 4 to 8 rounds took to the order 44% of the rules of the business. Nearly all that was missing had never been asked. Does it help that somebody who does not talk with the client reads the talk and says what is still open? Or is it enough that the one who talks reads it again?

## 2. Design

| Arm | What happens when the one who talks has nothing left to ask |
| --- | --- |
| `plain` | It is read back to the client and the order is written, as in E34 |
| `again` | The same one reads the talk again and lists what is open, 15 things at most, and asks them. Twice at most |
| `inspect` | An inspector does that reading, with a way of looking: follow the life of each thing, think of each action done twice, late, at once or without the right to, of who sees what, and of each limit. Twice at most |

- Four businesses that were not used to write the inspector: rides, laundry, vet and marketplace. Two talks for each arm in each one, **24 talks**. The four have 141 rules.
- The client is the one of E34: it knows its business whole, answers what it is asked, and brings up two things at most of what nobody asks.
- The most rounds, 20, and the most money are the same in the three arms.
- The orders are marked by readers who get them mixed and without the name of the arm: each rule is said whole, in part, wrong or absent. Two of the businesses are marked twice, to see whether readers agree.

## 3. Rule, fixed now

- **An arm is better than `plain`** if it takes to the order at least 10 points more of the rules, over all, and more than `plain` in at least three of the four businesses.
- **`inspect` is taken** if it is better than `plain` and passes `again` by 5 points or more. If `again` is better than `plain` and `inspect` does not pass it by 5, `again` is taken: one operator less.
- If neither is better, the interview stays as it is, and what is missing has to come from somewhere else.
- Counted apart: rules said wrong, rounds, questions, words of the order and cost. A client of flesh and blood would get tired; the rule does not see it.

**What the assistant expects:** `plain` 45%, `again` 55%, `inspect` 65%.

## 4. Limits known before

- The inspector was written knowing, in general words, what the talks of E34 lost. That is why it is tried on other businesses.
- The rules were written by models. They hold details that many owners would not care for.
- It measures the order, not the application.
- The client is a model: it does not get tired and it answers everything.

## 5. Results (2026-12-26)

Marks in [`data/marks.csv`](data/marks.csv), talks in [`data/talks.csv`](data/talks.csv), count in [`data/score.py`](data/score.py), written before any mark was seen.

| | `plain` | `again` | `inspect` |
| --- | --- | --- | --- |
| **Rules said whole in the order** | **39.0%** | **43.6%** | **47.5%** |
| In part, wrong, absent | 11.0, 3.9, 46.1 | 6.7, 4.6, 45.0 | 11.3, 5.3, 35.8 |
| Laundry, marketplace, rides, vet | 25, 51, 53, 24 | 32, 44, 61, 36 | 28, 68, 53, 38 |
| Rounds of questions, mean | 5.9 | 15.1 | 13.8 |
| Dollars for each talk | 0.033 | 0.082 | 0.085 |

- **By the rule, neither is better than `plain`.** `inspect` passes it in three businesses of four, but by 8.5 points and not 10. `again` passes it by 4.6.
- **Two talks of the same arm differ a lot:** with the inspector, 49% and 87% in the marketplace. With two talks for each business, 8.5 points may be luck.
- **Five of the 16 long talks reached the limit of 20 rounds** without ending, and in three of them nobody read the talk again, so they had no treatment.
- **Two readers agree** on whether the rule is there in 398 of 408.
- The assistant expected 45, 55 and 65.

## 6. Deviations

- One reader of the vet wrote the letters of three orders displaced: C for D, D for E, E for C. It was seen because its counts were the ones of the other reader in another order, and confirmed because its quotes come from those files and because, once put right, the two agree. It was corrected before opening which arm was each letter. `marks.csv` keeps the letter written and the true one. Without correcting it the decision is the same (39.0, 42.6, 48.6).

## 7. What changes

- The interview of the line stays without an inspector.
- Asking has a ceiling: with 14 rounds, more than what a person bears, half of the rules stay out. The next thing to try asks for less effort from the client: show in writing how everything will work, also what nobody said, and let them correct it.

## 8. Correction of 2026-12-26: the client left its part

An agent apart read the talks to look for the cause of what is missing ([its report](../E36-correct-instead-of-remember/data/diagnosis.md)). The assistant checked its main finding by searching every talk.

- **In at least four long talks the model that played the client began to answer as an assistant,** with sentences such as "What would you like me to do?": one of `inspect` in the laundry, one of `inspect` in the marketplace, and one of `again` in the laundry and in the vet. In two of the four it recited its notes. None of `plain`. In others it spoke of "my notes".
- **It touches the result.** Without the 19 rules that came out that way, `inspect` falls from 47.5% to 40.8%, against 39.0% of `plain`. Leaving those businesses and talks out of every arm gives the opposite, 44.3% against 34.5%. So the talks do not say whether the inspector helps.
- **The sentences of section 7 have no support:** that asking has a ceiling, and that the interview stays without an inspector because of this experiment.
- **The cause is of the instrument:** the part was given at the beginning of a long message, under the instructions of a coding agent. It was not checked in the talks before they were marked, and it should have been.
- **Repaired in [`talk.mjs`](../../bench/line/talk.mjs):** the part is now the instructions of the model, its turn is said at the end, a turn out of its part is asked again and counted, and a talk with three in a row is thrown out. The client also tells apart what it does not know from what it knows and nobody asked well.
- The question goes to [E37](../E37-say-what-is-free/README.md), with other businesses.
