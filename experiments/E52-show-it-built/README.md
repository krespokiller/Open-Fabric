# E52: show the client what was built, and let them correct it

**Taken. From 67 to 96 of 123 rules, 30 more tests passed and none lost, for 2.22 dollars and ten short readings.** The long interview, with 38 rounds, gives 89. Two sessions made on the way changes in how the server is called that nobody asked for, and that is corrected in the request.

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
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

## 5. Results (2026-12-27)

| | Rules, of 123 | Dangers, of 40 | Dollars, in all | What it asks of the client |
| --- | --- | --- | --- | --- |
| `plain`: short interview, one session | 67 | 31 | 1.0 | 8 rounds |
| `parts`: long interview, one session | 89 | 37 | 1.2 | 38 rounds |
| **`plain`, shown and corrected** | **96** | 32 | 3.2 | 8 rounds, and to read 10 parts of some 230 words |
| `whole`: an order that says everything | 118 | 34 | 1.3 | It cannot be had |

With the set-up of the examination helped in the same way for all. The interviews cost some cents more, that are not in the table.

By the rule: 15 rules more, yes, 29. Three lost at most, yes, none. No fewer dangers, yes, 32 against 31. 2.50 dollars at most, yes: 0.46 to write what it does, 0.05 the client, 1.71 to correct.

**What it looks like as it is, without help: 8 of 123.** The corrected application asks for things in calls that did not need them before: a photo to have been uploaded, a header with who does it, a field more. The owner had asked for a part of what is behind (that it is known who did it, that a shop is visited) and not for that form. For somebody who already calls that server, it broke. This matters in a business with others connected to it, and it was not foreseen: the request did not say it. Now [`correct.md`](../../bench/line/requests/correct.md) does.

**About the help.** The examination stops at the first step that it does not expect, and one missing step hides a hundred tests. The help makes that step if the application asks for it and changes nothing if it does not. Somebody apart wrote it, without helping any test whose subject is that step, and the application of reference still passes everything. It was made after seeing the first results of E49, and grew here with what this application asked for. That is a freedom that was not in the design.

**What comes next.** A second round, and the same beginning from the bare idea without any interview: [E53](../E53-from-the-idea/README.md).
