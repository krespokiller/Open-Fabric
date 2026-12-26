# E36: is it easier to correct than to remember?

**Hardly. With a written proposal to correct, the order holds 43% of the rules, and without it 39%. The rule asked for 10 points more. It does no harm, costs a cent and no more rounds, and it is not the answer.**

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
| Thesis | None: it chooses how the first station of the line works |
| Scope | Haiku as the one who takes the order and as the client, the four businesses of E35 |
| Proposed by | The assistant, on 2026-12-26. The owner has not confirmed it |
| Dates | 2026-12-26 |

## 1. Question

[E35](../E35-interview-inspector/README.md) showed that asking more than twice as much brings 8 points more of the rules to the order. People remember little when they are asked, and see at once what is wrong when they read it. If the workshop writes how everything will work, also what nobody spoke of, and the client corrects it, does more of the business reach the order?

## 2. Design

| Arm | What the client gets when the questions end |
| --- | --- |
| `plain` | What was understood is read back, and what will be decided is said aloud. The 8 talks of E35 |
| `propose` | Two pages at most that say how everything will work, as if it were already working. What nobody said is there too, with a figure, marked as supposed |

- **In pairs:** each talk of `propose` starts from the questions and answers of one talk of `plain`, without its reading back. The two differ only in that last step and in the order that comes out of it.
- The client is the same: it reads once, corrects what is not so, and of what is not mentioned it brings up two things at most.
- The 16 orders are marked again, mixed and without the name of the arm, by one reader for each business, and by a second one in laundry and marketplace.

## 3. Rule, fixed now

`propose` is taken if it takes to the order at least 10 points more of the rules, over all, and more than `plain` in at least three of the four businesses, **and** the rules said wrong do not grow by more than 5 points. If the last one fails, what is supposed does harm and it is not taken.

**What the assistant expects:** 60% against 39%, with 5 points more of rules said wrong. So it can fail by the second part.

## 4. Limits known before

- **The client corrects because it is a model that compares with its notes.** A person who reads two pages in a hurry lets things pass. This measures the most that it can give.
- The step was written after seeing that E35 did not reach its rule, on the same four businesses, of which only counts were seen.
- A rule that the workshop guesses right counts as said, although the client did not say it. For the builder it is the same.

## 5. Results (2026-12-26)

Marks in [`data/marks.csv`](data/marks.csv), count in [`data/score.py`](data/score.py), written before any mark was seen.

| | `plain` | `propose` |
| --- | --- | --- |
| **Rules said whole in the order** | **39.4%** | **42.9%** |
| In part, wrong, absent | 9.2, 5.0, 46.5 | 11.0, 4.3, 41.8 |
| Laundry, marketplace, rides, vet | 29, 53, 49, 24 | 29, 58, 50, 32 |

- **By the rule it is not taken:** 3.5 points more, and not 10. It is more in three businesses of four, by little.
- **What was supposed did no harm:** the rules said wrong did not grow.
- **The marks are steady.** Two readers agree in 288 of 292 on whether the rule is there. The orders of `plain`, marked in E35 by other readers, get the same answer in 267 of 282.
- The assistant expected 60% and was wrong. What is absent stays absent: the proposal does not mention it, so there is nothing to correct.

## 6. Deviations

- The first reader of the laundry copied hardly any exact words in its four orders, so their names could not be checked by its quotes. The second reader, whose quotes do check, agrees with it in 133 of 136 on whether the rule is there.

## 7. What changes

Nothing is taken. Before a fourth attempt, somebody has to look at what is missing and why, also whether the client that is simulated answers "it does not matter to me" to things that its notes do say.

**Added on 2026-12-26, after looking.** [`data/diagnosis.md`](data/diagnosis.md) and [`data/causes.csv`](data/causes.csv), by an agent apart, one reader: of 481 pairs of rule and talk that are missing, in 212 the subject came up and nobody asked to the end, and in 192 nobody touched it. 177 are decisions of the business or figures of the trade. The other 304 are common sense or behaviour of the software, that a house standard could cover at most. The simulated client explains 35. Here it did not leave its part in any talk, so the result of E36 stands, with a client that waved away more than it should.
