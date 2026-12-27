# E40: is the line better than asking Claude Code for the same thing?

**Not decided yet: designed on 2026-12-27, while the first two applications of the line are being built and before anybody has seen one.**

| Field | Value |
| --- | --- |
| Status | `designed`, exploratory |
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
