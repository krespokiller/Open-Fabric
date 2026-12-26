# E35: does an inspector make the interview complete?

**Not decided yet: designed on 2026-12-26, before it runs.**

| Field | Value |
| --- | --- |
| Status | `designed`, exploratory |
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
