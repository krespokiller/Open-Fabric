# E56: the client marks the sentences that are wrong

**Not decided yet: designed on 2026-12-27, before it runs.**

| Field | Value |
| --- | --- |
| Status | `designed`, exploratory |
| Thesis | None |
| Scope | Claude Code with Haiku, Next.js, the large application of [E49](../E49-one-builder/README.md), a simulated client |
| Proposed by | The assistant, on 2026-12-27. The owner has not confirmed it |
| Dates | 2026-12-27 |

## 1. Question

A client who writes a lot takes the application from 40 to 101 rules ([E53](../E53-from-the-idea/README.md)), and one who writes less leaves it in 65 ([E54](../E54-two-sentences/README.md)). What is shown is already made of short sentences, each one true or false. If the client touches the ones that are wrong and says in a few words how it is, does it give as much for less?

## 2. Design

The same application `idea` and the same ten parts of E53 and E54, some 130 sentences, now each with its number. For each part the client gives the numbers that are wrong, with 15 words at most for each, and one more line for something serious that is missing (`--marks` of [`show.mjs`](../../bench/line/show.mjs)). A program sees that it keeps to it, and asks again if it does not. Then a session puts it right with the same request as in E54, and it is examined as before, with the same help in the set-up.

## 3. Rule, fixed now

- **It goes into the line as the way to answer** if it passes at least 89 rules, no fewer dangers than `idea` (28), and the client writes fewer words than in E54 (959).
- Between 70 and 88 it is better than the short answer and is not enough alone: the interview of 8 rounds is tried in front of it.
- Fewer than 70, it goes.

**What the assistant expects:** 85 rules, with some 500 words.

## 4. Limits known before

- One application, once, and E54 showed that one thing misunderstood can weigh 16 tests.
- A model touches each sentence that is wrong. A person gets tired by the fortieth. Reading is still 2,236 words, and that does not change here.
