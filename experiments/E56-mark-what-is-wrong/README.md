# E56: the client marks the sentences that are wrong

**Better than short answers and not enough alone: from 40 to 72 of 123 rules, with 738 words and without losing anything.** By the rule, the interview of 8 rounds is tried in front of it: [E58](../E58-talk-and-mark/README.md).

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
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

## 5. Results (2026-12-27)

[`data/marks.csv`](data/marks.csv): each test by its number.

| From `idea`, corrected by a client who | Words | Rules, of 123 | Dangers, of 40 | Rules without help | Tests lost |
| --- | --- | --- | --- | --- | --- |
| Says nothing | 0 | 40 | 28 | 26 | |
| Answers short ([E54](../E54-two-sentences/README.md)) | 959 | 65 | 25 | 8 | 13 |
| **Marks what is wrong** | **738** | **72** | **32** | **56** | **0** |
| Writes a lot ([E53](../E53-from-the-idea/README.md)) | 2,176 | 101 | 38 | 8 | 0 |

By the rule, between 70 and 88. The assistant expected 85 with 500 words: it was too hopeful in both.

- With fewer words than the short answer it gives somewhat more, and it breaks nothing. This time the correction did not change the calls in what the examination needs: without help it wins too, 56 against 26. That may be because the client asks for exact things, or chance.
- 9 of the tests that fail are the refusal of an instalment, which `idea` already had.
- What is left between 72 and 101 is what a client says when they write, and does not say when they only mark: what is not on the page. A mark falls on a sentence that exists.
