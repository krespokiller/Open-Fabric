# E39: does the client see in the finished software what nobody asked them?

**By its rule, not taken: correcting with what the client said takes the mean from 68.8% to 63.8%, because two of the eight servers were left almost useless. In the other six it goes from 67.6% to 81.4%, and correcting without the client moves nothing.** The client's words are worth a lot, and the repair is what fails.

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
| Thesis | None: it chooses the third station of the line |
| Scope | Claude Code with Haiku, Next.js, four businesses, the servers of [E38](../E38-house-standard/README.md), a simulated client |
| Proposed by | The assistant, on 2026-12-27. The owner has not confirmed it |
| Dates | 2026-12-27 |

## 1. Question

When the order says everything, Haiku passes 99% of the exams (the controls of E38). From a talk it passes about two thirds. Asking more ([E35](../E35-interview-inspector/README.md)), proposing before building ([E36](../E36-correct-instead-of-remember/README.md)) and telling what will be free ([E37](../E37-say-what-is-free/README.md)) did not bring what is missing. In those three, somebody had to imagine what could be missing. A finished server needs no imagination: it already behaves in some way in everything. If somebody reads that behaviour in it and tells it to the client, does the client correct what is wrong, and does the repair stay whole?

## 2. Design

It starts from the eight servers of the arm `order` of E38, as they were delivered.

1. **The mirror.** A session reads the finished project and writes, in everyday words, how it behaves in what the order does not settle ([request](data/request-list.md)). One list for each server.
2. **The client reads the list** and says what is not so ([`review.mjs`](../../bench/line/review.mjs)).
3. **The repair.** From the same server and the same list, two arms:

| Arm | What the one who repairs has |
| --- | --- |
| `alone` | The list, and the request to correct by its own criterion what would harm the owner ([request](data/request-alone.md)) |
| `client` | The list, and what the client answered ([request](data/request-client.md)) |

16 repairs in 8 pairs, and the arm that goes first alternates. The exams of rules and hazards judge before (they are those of E38) and after.

## 3. Controls

| Risk | What is done |
| --- | --- |
| Any second pass improves, with the client or without | It is what `alone` measures |
| The simulated client knows the exam | It has the same file as in the talk, and it is told to answer only what the list touches, and two things more at most |
| The list says rules that nobody told | Who writes it sees only the project and its order. It says how the software is, never how it should be |
| The repair breaks what was right | It is counted apart |

## 4. Rule, fixed now

It counts the tests of rules and hazards together, each server with its share.

- **The station is taken** if `client` gains at least 8 points over the server that it started from, is at least 5 points above `alone`, is better than `alone` in at least 6 of the 8 pairs, and breaks at most 3% of what passed.
- If `alone` gains as much, the second pass is taken without the client.
- If the client corrects and the repair does not carry it to the server, what fails is the repair. If the client does not correct, what fails is the list: by reading apart, it is counted how many of the lost rules the list touched, how many the client corrected and how many reached the server.
- **The line reaches its goal** if the mean of the rules in `client` is 90%.

**What the assistant expects:** from 68% to 80% with the client and to 71% alone. The goal is not reached with one round.

## 5. Limits known before

- A real client reads with less patience than a model. A list of dozens of sentences is long, and the screens could show it better.
- One round only.

## 6. Results (2026-12-27)

16 repairs, all finished, for 6.09 dollars with the lists. Rules and hazards together, each server with its share: [`data/marks.csv`](data/marks.csv).

| Server | Before | `alone` | `client` | Lost with `client` | Won with `client` |
| --- | --- | --- | --- | --- | --- |
| salon-1 | 56% | 58% | 55% | 10 | 9 |
| salon-2 | 62% | 65% | 83% | 8 | 28 |
| payouts-1 | 76% | 76% | 85% | 0 | 8 |
| payouts-2 | 76% | 74% | 98% | 0 | 18 |
| lending-1 | 80% | 83% | 86% | 4 | 9 |
| lending-2 | 77% | 81% | 5% | 61 | 0 |
| marketplace-1 | 67% | 14% | 17% | 46 | 4 |
| marketplace-2 | 57% | 54% | 82% | 0 | 21 |
| **Mean** | **68.8%** | **63.3%** | **63.8%** | 129 of 471 | 97 |

The rule, line by line:

| Asked for | Result | Met |
| --- | --- | --- |
| At least 8 points over the start | -5.0 | no |
| At least 5 points above `alone` | 0.5 | no |
| Better than `alone` in 6 of the 8 pairs | 6 | yes |
| Breaks at most 3% of what passed | 27% | no |
| The goal of the line: 90% of the rules | 61% | no |

The assistant expected 80% with the client and 71% alone. Both are wrong.

**What is left of it.**

- **The client does see what nobody asked them.** In the six servers that were not left useless, `client` gains 13.8 points and `alone` 0.9. payouts-2 passes 52 of its 54 rules and all its hazards. This grouping was made after seeing the results, so it says where to look and decides nothing.
- **A second pass without the client is not worth its price,** in these four businesses.
- **The damage is not the client's doing alone.** marketplace-1 falls as much when nobody asked for anything (46 tests lost in both arms).
- It is the damage seen in one larger application in [E52](../E52-show-it-built/README.md) and [E53](../E53-from-the-idea/README.md), there with other requests. The machine of the calls, which was made for that, is tried on these servers in [E59](../E59-calls-other-businesses/README.md).

**Not done.** The design said that, if the client corrects and the server does not follow, it would be counted how many of the lost rules the list touched, how many the client corrected and how many arrived. It has not been counted. The cause of the two that fell has not been read here either.

**Correction to the archives.** In five of them the closing text of the session named a folder of the machine. It was replaced by `<work>`; nothing else was touched.
