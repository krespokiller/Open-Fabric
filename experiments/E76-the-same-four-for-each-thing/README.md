# E76: the same four questions, for each thing that the business has

**It goes on to a trial with servers. In four businesses that were not looked at to choose the questions, they bring 25 of the 39 facts that were missing (64%), and as many questions drawn by lot bring 15 (38%).** Reported on 2026-12-29. On paper only: what a server makes of it is not known yet.

Designed on the same day. The questions of `every` had begun to be asked some minutes before the design was written; nobody had looked at an answer.

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
| Thesis | None: it chooses a station of the line |
| Scope | The order on paper, and not the server. Claude Code with Haiku asks and plays the client. Ten businesses |
| Proposed by | The assistant, on 2026-12-29. The owner has not confirmed it |

## 1. Question

A reader went through the 86 tests that the six servers of [E75](../E75-six-that-nobody-has-seen/README.md) still lose. 57 are lost in the talk and the sheet, and 20 in the building. 23 of them come from four questions that would be the same in every business: what goes first in a list, how many things may be open at once, whether something can be written down with a day that has gone by, and what has to come before a step. If each is asked once for each list, each thing and each step, does what was missing come into the order?

[E69](../E69-ask-first-whom-it-binds/README.md) asked nearly this and was not taken. Its reader said why: each question asked several things at once and the client got lost, the new ones took the place of others in the sheet, and a "no rule" took good rules out of the order. Here a program writes the questions, with one single thing in each; they are apart from the sheet; and what has no answer changes nothing ([`every.mjs`](../../bench/line/every.mjs)).

## 2. Why on paper

23 tests are 4 points of the mean, and with six businesses nothing under 5.6 can be told from chance ([E72](../E72-how-much-is-chance/README.md)). So a trial with servers could not see this even if it came out perfect. What can be seen is whether a fact that a test needs is in the order: it has nearly no chance in it and costs cents. What is written plainly is nearly always built (E69), so a fact that comes into the order is worth something. How much, only a server says.

## 3. What is compared

From the talk and the sheet that each business already had:

| Arm | What it is |
| --- | --- |
| `sheet` | The order as the sheet left it |
| `every` | Besides, the four questions for each thing |
| `drafts` | The control: besides, as many questions as `every` asked, drawn by lot from those that the sheet drafted and left out. If it gives the same, what counts is to ask more and not what is asked |

| Group | Businesses | What it says |
| --- | --- | --- |
| Tuning | The six of E75 | Nothing by itself: the four questions were chosen by looking at what these lose |
| Apart | Courier, daycare, florist and gym, with the sheets of E69 | It decides. Their losses were not looked at to choose |

A reader who did not write the station takes each test of each exam, says which fact it needs, and looks for it in the order of `sheet`. For those that are missing, the reader looks in the other two orders: it is there and right, it is there and wrong, or it is not there. And also for the opposite: facts that were right in `sheet` and that an arm contradicts.

### A fault of the program, found on the way

The reader of the six of tuning finished first and saw that many questions about steps had lost the name of the step. The assistant looked at the lists, without the answers: the model does not always put the bars where it is told. In seven of the ten businesses the questions about steps had only half of the name, and in three there was no question at all about how many may be open at once.

It was put right **before anybody had told the result of the four apart**, and their `every` is made again with the new version (`every2`). In it there is besides one question less: how far ahead something can be written down. In tuning it brought none of what was missing, one thing wrong and one against. `drafts` stays as it was. The first version is told too.

In gym the client went on with the talk and did not see the sheet: 64 questions without any answer. Now the second try goes without the talk, and the station stops if more than a fifth comes back empty.

## 4. Rule, fixed now

In the four businesses apart:

1. It goes on to a trial with servers if `every` brings, right, a quarter or more of the facts that were missing, and at least one and a half times what `drafts` brings.
2. Not if what it brings wrong or contradicts is more than a fifth of what it brings right.
3. 1 dollar at most.
4. It is judged on `every2`.

**What the assistant expects:** a third of what is missing in the four apart, half in the six, and `drafts` a sixth. It has been too optimistic nearly every time.

## 5. Results

One reader for each group, who had not written the station. Facts and not tests: one fact of florist holds 17 tests. [`data/score.mjs`](data/score.mjs) counts them. In each arm, right / wrong / against.

| Business | Facts that `sheet` does not have right | `every`, first version | `drafts` | `every2` |
| --- | --- | --- | --- | --- |
| Courier | 7 | 4 / 0 / 0 | 1 / 0 / 0 | 3 / 1 / 0 |
| Daycare | 3 | 2 / 0 / 0 | 0 / 0 / 0 | 3 / 0 / 0 |
| Florist | 12 | 10 / 0 / 0 | 3 / 0 / 0 | 11 / 0 / 0 |
| Gym | 17 | 8 / 1 / 0 | 11 / 0 / 0 | 8 / 0 / 0 |
| **Apart** | **39** | **24 / 1 / 0** | **15 / 0 / 0** | **25 / 1 / 0** |
| Pharmacy | 7 | 6 / 0 / 0 | 2 / 0 / 0 | |
| Hostel | 12 | 3 / 0 / 0 | 5 / 0 / 0 | |
| Repairs | 14 | 5 / 1 / 1 | 3 / 0 / 0 | |
| Coworking | 11 | 4 / 0 / 0 | 2 / 0 / 0 | |
| Catering | 7 | 4 / 0 / 0 | 2 / 0 / 0 | |
| Schoolbus | 8 | 5 / 2 / 2 | 0 / 0 / 0 | |
| **Tuning** | **59** | **27 / 3 / 3** | **14 / 0 / 0** | |

Of the 25 of `every2`, 15 come from what has to be there before a step. The order of a list and the day that has gone by give 3 each.

About 0.80 dollars, with the tries of gym that were lost.

## 6. Verdict

1. **Holds.** 64% where a quarter was asked for, and 1.67 times what `drafts` brings, where 1.5 was asked for.
2. **Holds.** 1 wrong and none against for 25 right.
3. **Holds.**

**It goes on to servers**, in [E77](../E77-asked-once-for-each-thing/README.md). The assistant expected a third in the four apart, half in the six and a sixth for `drafts`: too little in the first and in the last.

## 7. What it says, and what it does not

- **To ask more also brings, whatever is asked.** 60 questions by lot, of those that the limit of 80 had left out, bring 38% of what was missing and nothing wrong. In gym and in hostel they bring more than the four. So the advantage of the four is real by the rule and not large: one fact of daycare on which the reader doubted would leave it at 1.56.
- It is another hour of a client. 56 questions after 80 is more than a person puts up with, and this client is a model that does not tire. If servers say yes, what comes next is to take out of the sheet what gives nothing.
- The line between a fact that is missing and what anybody would do is the judgement of one reader: sure in about 30 of the 39.
- For schoolbus, the reader saw the new parts before writing which facts were missing. In the other nine it was the other way round, as was asked.
- `every2` leaves some people out of two lists in one business, outside what its exam looks at.
