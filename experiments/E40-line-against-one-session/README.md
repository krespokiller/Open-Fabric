# E40: is the line better than asking Claude Code for the same thing?

**The parts are not worth it, and the interview is.** With the same order, the line in parts makes 62% and 58% of what the business needs work, and one single session 63% and 60%, for about a seventh of the money. The same single session with only the bare idea makes 35% and 43%. By the rule fixed before, the parts go, and the line is an interview and a builder.

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
| Thesis | None yet |
| Scope | Claude Code with Haiku, Next.js, two large applications that the owner of the project asked for, a simulated client |
| Proposed by | The assistant, on 2026-12-27. The owner gave the ideas and has not confirmed the rule |
| Dates | 2026-12-27 |

## 1. Question

Until now the line made small businesses in two sessions. With [`fabric.mjs`](../../bench/line/fabric.mjs) it makes a large application by parts: a plan, a session for each module, a session for each kind of person, and one that lives a day in it before it is delivered. All that is worth nothing if one session of Claude Code, asked for the same thing, does as well.

## 2. Design

| Arm | What the builder gets | Sessions |
| --- | --- | --- |
| `idea` | The idea, as a person would write it | One |
| `order` | The order that came out of the interview | One |
| `line` | The same order | Plan, modules, screens and finish: 11 or 12 |

`idea` against `order` says what the interview is worth. `order` against `line` says what the parts are worth. Two applications: 6 in all. A single session may spend up to 3 dollars and stops when it thinks that it has finished ([request](data/request-direct.md)). The line may spend 8.

**How they are judged.** Each application has other addresses, so a program cannot examine it. From what the client knows, somebody apart writes a list of things that can be seen in use, at least 40 for each application, before seeing any. Examiners who do not know the arm use each application, with the browser and through its addresses, and mark each one: works, fails, or is not there. A second one repeats a third of them. Apart: serious failures of money, of permissions and between businesses.

## 3. Rule, fixed now

- **The line is worth it** if in both applications it has at least 15 points more of things that work than `order`, and no more serious failures.
- **The interview is worth it** if in both `order` has at least 15 points more than `idea`.
- If `order` is within 5 points of `line`, the parts go: one good session is enough, and the line is an interview and a builder.
- Cost and minutes are published and do not decide.

**What the assistant expects:** `idea` 35%, `order` 50%, `line` 70%.

## 4. Limits known before

- Two applications, one of each arm. It can show a large difference and nothing finer.
- The orders and the applications belong to the owner and are not published. The marks are, by number.
- The client is a model that knows what the owner said and what the assistant added.

## 5. Changes to the line while it works

Written on 2026-12-27, when both lines were still making modules, no screen had been made and nobody had examined any application, neither of the line nor of one session.

- **A relay.** In the third application the module of the fees spent the 1.50 dollars of a station before it ended, and the line stopped. Now a station whose money or time runs out hands over to a fresh session, which goes on from what is there, up to two times. The limit of 8 dollars does not change.
- **Finished pieces for the screens** ([E45](../E45-finished-interface/README.md)), from the first station of screens on. The arms of one session did not have them. So `line` against `order` compares the line whole, with what it brings, and does not say how much is of the parts and how much of the pieces.

## 6. How the examination is done

Written on 2026-12-27, after the line had finished the application of the residential complex and before anybody had examined it.

- The three applications of one business carry names that say nothing, by lot, and what says how they were made is taken out (the order, the plan, the checks).
- Each examiner marks **the same 20 of the 60 points in the three applications**, so that the same eyes measure the three. A fourth repeats 20 points taken by lot. The order in which they go through the applications changes from one to the next.
- Each examiner has each application for themselves, with its own empty database, and can move its clock.
- What the examiner could not try is left out of the count, and it is said how many.
- The application of collections is examined in the same way when it is finished. The rule needs both.

## 7. The first application: the residential complex (2026-12-27)

| Arm | Works | Fails | Is not there | Works, of 60 | Points marked as serious that work, of 34 | Serious failures seen | Cost | Minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `idea` | 21 | 22 | 17 | 35% | 13 | 8 | 1.04 | 18 |
| `order` | 38 | 15 | 7 | 63% | 22 | 12 | 1.04 | 24 |
| `line` | 37 | 17 | 6 | **62%** | 22 | 7 | **7.77** | 161 |

The assistant expected 35, 50 and 70. It was right about the idea, and wrong about what matters.

- **The line cannot be worth it any more**: the rule asks for 15 points more than `order` in both applications.
- **The interview** gives 28 points here. It needs the second application.
- `line` and `order` do not work in the same places: 6 points only in `order` and 5 only in `line`. Neither is a part of the other.
- The examiners saw fewer serious failures in `line`. The list has repetitions, because two examiners may see the same one, and it was made without a fixed list. It is an indication and no more.
- The fourth examiner gave the same mark in 50 of 60, and agreed on whether it works in 51 of 60. In what they repeated: `order` 15 of 20 and the others 13; `line` 14 against 15; `idea` 6 and 6. The difference between `line` and `order` is inside that noise.

**Two things about the line that the examiners found:**

- Several things work through an address and have no screen. The modules made them, and the sessions of screens, which come after, did not get to them.
- The last station had 0.30 dollars left of the 8, spent 0.07 and said that it had not lived the day in the application. The modules spent the money.

Data: [`data/marks-residential.csv`](data/marks-residential.csv).

**Where it is lost.** Afterwards somebody who had not seen the marks said which of the 60 points the order says. This is what works of each kind:

| The order says it | Points | `idea` | `order` | `line` |
| --- | --- | --- | --- | --- |
| Whole | 27 | 8 | 21 | 23 |
| In part | 18 | 8 | 12 | 11 |
| Not at all | 15 | 5 | 5 | 3 |

Of the 22 points that do not work in `order`, 16 were not said, or not whole. What comes next is [E49](../E49-one-builder/README.md).

## 8. The second application: loans and collections (2026-12-27)

Written before any mark: **the line did not finish it.** After 10 stations, 213 minutes and 7.96 of its 8 dollars, the screens of the collector and the last station were missing, and it stopped. What it had is what is examined, because that is what its owner would have in hands. The two of one session finished: 1.12 dollars and 19 minutes with the order, 1.04 and 23 with the idea. It is examined as the first, with names by lot and four examiners.

| Arm | Works | Fails | Is not there | Works, of 60 | Points marked as serious that work, of 30 | Serious failures seen | Cost | Minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `idea` | 26 | 31 | 3 | 43% | 12 | 17 | 1.04 | 23 |
| `order` | 36 | 19 | 5 | 60% | 22 | 10 | 1.12 | 19 |
| `line`, unfinished | 35 | 20 | 5 | **58%** | 22 | 9 | **7.96** | 213 |

The fourth examiner gave the same mark in 55 of 60.

| The order says it | Points | `idea` | `order` | `line` |
| --- | --- | --- | --- | --- |
| Whole | 38 | 17 | 28 | 27 |
| In part | 10 | 6 | 5 | 6 |
| Not at all | 12 | 3 | 3 | 2 |

- **The one that talks is bad in all.** Of the 10 points about how the agent talks, `idea` passes 4 and the other two pass 1. The three tell the debt to somebody who may not be the client, and write down agreements that the client did not accept. Here a longer order did not help.
- **The list had a hole, and it favours `order`.** Its screen to create a client always fails, and no point looks at that. Two examiners found it and created the clients in the database. With it, `order` is not usable as delivered, in spite of its 60%. The list is not touched afterwards. It is the kind of thing that an inspection has to stop.
- `line` had no screens for the collector, and what they do was tried by its addresses.

## 9. By the rule

| Question | First | Second | Rule | Verdict |
| --- | --- | --- | --- | --- |
| Is `line` better than `order`? | -1 point | -2 points | 15 in both | **No. Within 5 points: the parts go** |
| Is `order` better than `idea`? | +28 points | +17 points | 15 in both | **Yes: the interview stays** |

**What it means.** Cutting the work gave nothing that can be measured, and used up the money that the inspection needed. What is not said to the builder is not built, and of what is said, one session leaves about one in four without working. So there are two places to work in: the interview and the inspection. [E49](../E49-one-builder/README.md) tries both.

**None of the three is an application that can be delivered.** Around 60% and with serious failures, it is a good start and no more.

Data: [`data/marks-collections.csv`](data/marks-collections.csv).
