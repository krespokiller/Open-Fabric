# E45: do finished pieces make a better interface than a designer that starts from nothing?

**Yes, by the rule fixed before: two blind readers preferred the finished pieces in 21 of 24 answers, and the server lost nothing.** The owner has not said yet what they think.

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
| Thesis | None. It is about putting together in place of writing |
| Scope | Claude Code with Haiku, one finished application with 13 screens, Next.js |
| Proposed by | The assistant, on 2026-12-27. The owner has not confirmed it |
| Dates | 2026-12-27 |

## 1. Question

The line had no pieces for screens. Each session wrote its own style, and a session of design that only received good advice (`design.md`) changed the colours, tidied the forms and left on a computer a menu that takes a quarter of the screen. Does the same model do better when it puts together finished pieces?

## 2. Design

The same application, with the same server, whose screens are correct:

| Arm | What the session gets |
| --- | --- |
| `advice` | [`design.md`](../../bench/line/requests/design.md): how a good designer looks. Already built, 0.31 dollars |
| `pieces` | [`interface.md`](../../bench/line/requests/interface.md) and the folder [`pieces/interface`](../../bench/line/pieces/interface/README.md): the frame, lists, forms, money, what waits, what happened. They are made on Mantine (MIT) |

`pieces` begins from what `advice` left, after its last repair, because that is the application whose server is complete. So it begins from a better point than `advice` did.

**How they are judged.** The same program puts the same people and movements in both and takes the same pictures, on a computer and on a phone. Two readers who do not know what each one is, and do not see the code, choose in each pair with which one they would rather work, and why. The order of each pair is by lot. The assistant wrote the pieces, and does not judge. Apart, by program: accessibility failures of axe, screens wider than the phone, and the exam of the server.

## 3. Rule, fixed now

The pieces stay in the line if all of these hold:

- both readers prefer `pieces` in at least 70% of the pairs;
- it has no more serious or critical failures of axe than `advice`, and no screen wider than the phone;
- the exam of the server does not lose anything that passed (89 of 92);
- it costs less than 1.50 dollars.

**What the assistant expects:** they are preferred in 85% of the pairs, and they cost 0.80.

## 4. Limits known before

- One application and one session for each arm.
- The readers are models that look at pictures. They do not use the application, and they are not its people. The owner is, and what they say is worth more than this.
- The pieces were made after seeing what was wrong with `advice` in this same application.

## 5. Result (2026-12-27)

| Condition | Asked | Came out | Holds |
| --- | --- | --- | --- |
| Reader 1 prefers `pieces` | 70% | 11 of 12 (92%) | Yes |
| Reader 2 prefers `pieces` | 70% | 10 of 12 (83%) | Yes |
| Failures of axe, moderate or worse, `advice` against `pieces` | No more | 1 against 1 | Yes |
| Screens wider than the phone | None | None | Yes |
| Exam of the server | 89 of 92 | 89 of 92, the same two fail | Yes |
| Cost | Under 1.50 dollars | 1.16 | Yes |

**The pieces stay in the line.** The assistant expected 85% and 0.80 dollars: the preference was right and the cost was 45% more.

On the computer it was 12 of 12. The three answers for `advice` were all on the phone: the page of one client (both readers) and the form (one).

Words outside the lists, median of the twelve pictures: 49.5 in `advice`, 9 in `pieces`. Nobody had fixed this as a condition.

**What both readers said against `pieces`, without talking to each other:**

1. The last movements of a client do not say how much, nor if the money came in or went out. `advice` did say it. The session took away what the person had come to see.
2. The home does not say that a client waits for verification. It only counts the payouts.
3. The field of the amount does not say in which currency, nor how to write it.

The screens of movements had no amounts in either version, so that one comes from before.

Data: [`data/readers.csv`](data/readers.csv), [`data/screens.csv`](data/screens.csv).

## 6. What it does not say

- Both readers wrote that the two versions are easy to recognise after a few pairs. They did not know which was which, but their twelve answers are not independent.
- The program looked at six screens of each version, and not at all of them.
- `pieces` began from a better point than `advice`, and cost almost four times as much (1.16 against 0.31).

## 7. What changes

The guide of the pieces now says that simple is to take away words and boxes, never the figure the person came for, with these three cases. The simpler pieces of [E47](../E47-simple-screens/README.md) were already being tried when this was read, so that session does not have it. *Correction, the same day: that session was cut by the limit of the account and began again with the new guide.*
