# E36: is it easier to correct than to remember?

**Not decided yet: designed on 2026-12-26, before it runs.**

| Field | Value |
| --- | --- |
| Status | `designed`, exploratory |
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
