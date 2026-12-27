# E49: a long interview, one builder and an inspection

**Not decided yet: designed on 2026-12-27, before it runs.**

| Field | Value |
| --- | --- |
| Status | `designed`, exploratory |
| Thesis | None |
| Scope | Claude Code with Haiku, Next.js, one large application that the owner of the project asked for, with a simulated client |
| Proposed by | The assistant, on 2026-12-27, after the first half of [E40](../E40-line-against-one-session/README.md). The owner has not confirmed it |
| Dates | 2026-12-27 |

## 1. Question

In E40 the line in parts did not beat one session with the same order. Somebody apart then marked which of the 60 points that order said. Of those that it said whole, one session made 21 of 27 work. Of those it said in part, 12 of 18. Of those it did not say, 5 of 15. So of the 22 that did not work, 16 had not been said well: **the interview loses more than the building**.

The long interview of [E41](../E41-interview-by-parts/README.md) takes to the order twice what the plain one takes. Nobody had built anything with it. If its order is given to one single session, does the application get better in the same measure? And what does it bring to spend on an inspection what the parts used to cost?

## 2. Design

The largest of the four businesses, which has an examination by program: 124 rules and 39 dangers, tried before with an application that passes all. It asks by HTTP, and an annex says how the addresses are called. Every arm gets the same annex.

| Arm | The order | Sessions |
| --- | --- | --- |
| `plain` | Of the plain interview: 1,504 words, 27% of the points | One |
| `parts` | Of the interview by parts: 8,371 words, 54% of the points | One |
| `whole` | Says everything that is examined. It is the control: how much one session makes when nothing is missing | One |
| `parts-checked` | What `parts` left | Another one, with [`check.md`](../../bench/line/requests/check.md): it goes through the order point by point and puts right what does not work |
| `whole-checked` | What `whole` left | The same |

The request to build is that of the arms of one session of E40. Up to 3 dollars for each session.

## 3. Rule, fixed now

- **The long interview takes the place of the plain one** if `parts` passes at least 10 points more of the rules than `plain`, and not fewer dangers.
- **The inspection stays** if in both pairs it adds at least 8 points in the rules, loses at most 2 tests that passed, and costs less than 1.50 dollars each time.
- `whole` says how far the building is from the interview. If it does not pass 80%, the building is a problem too, and it is said.

**What the assistant expects:** `plain` 45%, `parts` 62%, `whole` 85%; the inspection adds 8 and 5.

## 4. Limits known before

- One application, one session of each. It can show a large difference and nothing finer.
- The examination does not see the screens.
- The annex names things, and so it says something of what has to be made. That helps `plain` more than the others.
- The simulated client answers 38 rounds without getting tired. A person will not.
- The order and the application belong to the owner and are not published. The marks are, by number.
