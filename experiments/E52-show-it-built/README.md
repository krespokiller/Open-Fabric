# E52: show the client what was built, and let them correct it

**Not decided yet: designed on 2026-12-27, before it runs.**

| Field | Value |
| --- | --- |
| Status | `designed`, exploratory |
| Thesis | None |
| Scope | Claude Code with Haiku, Next.js, the large application of [E49](../E49-one-builder/README.md), a simulated client |
| Proposed by | The assistant, on 2026-12-27. The owner has not confirmed it |
| Dates | 2026-12-27 |

## 1. Question

One session builds almost all that it is told: with an order that says everything it passes 118 of 123 rules ([E49](../E49-one-builder/README.md)). What fails is that the order does not say everything. The long interview takes more to the order, and needs 38 to 50 rounds, which no person will answer.

People remember little when they are asked, and see at once what is wrong in front of them. And building costs a dollar and twenty minutes. So the first version can be part of the interview: talk little, build, show it part by part, and correct. Does the client give then what they did not say before?

It was tried before on paper: to read back to the client how it was believed that the business worked gave little ([E37](../E37-say-what-is-free/README.md), [E43](../E43-short-interview-by-parts/README.md)). There the workshop guessed. Here somebody reads what the application really does, also in what nobody decided.

## 2. Design

It starts from `plain` of E49: an interview of 8 rounds and one session.

1. A session reads the application and writes for its owner how it works now, in six to ten parts of 250 words at most ([`show.md`](../../bench/line/requests/show.md)).
2. The client reads each part once and says what is not so, and two things at most that they miss in it ([`show.mjs`](../../bench/line/show.mjs)). It is the same simulated client, with the same file, and it knows what it talked before.
3. A session puts it right ([`correct.md`](../../bench/line/requests/correct.md)).

It is examined with the 163 tests of E49, in the two readings: as they are, and with the set-up helped in the same way for all.

## 3. Rule, fixed now

It goes into the line if, with the set-up helped, the application passes at least 15 rules more of 123 than before, loses 3 at most, passes no fewer dangers, and the three steps cost 2.50 dollars at most.

**What the assistant expects:** from 67 to 88. The long interview gives 89.

## 4. Limits known before

- One application, once.
- The client is a model that reads everything with care. A person skips. It is asked to read once, and nothing makes sure that it reads as a person does.
- It reads text. A person would see the screens themselves, which is easier for some things and hides others.
- Whoever writes what the application does can leave out what is wrong in it.
