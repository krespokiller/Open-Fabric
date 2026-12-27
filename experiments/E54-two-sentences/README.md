# E54: a client who answers in two sentences

**It does not hold. With a client who answers with less than half the words, the application passes 65 of 123 rules and not 101, and three dangers fewer than before it was corrected.** By the rule the interview comes back for whoever answers little, unless another way of answering is found: [E56](../E56-mark-what-is-wrong/README.md). And the calls broke again, with the request corrected: [E55](../E55-calls-that-hold/README.md).

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
| Thesis | None |
| Scope | Claude Code with Haiku, Next.js, the large application of [E49](../E49-one-builder/README.md), a simulated client |
| Proposed by | The assistant, on 2026-12-27. The owner has not confirmed it |
| Dates | 2026-12-27 |

## 1. Question

In [E53](../E53-from-the-idea/README.md) the application came from 40 to 101 of 123 rules after its client saw it once. That client wrote 2,176 words, some 220 for each part. A person with a business and a telephone writes one sentence, or two. How much is left of the gain?

## 2. Design

It starts from `idea` of E53 and from the same ten parts that were written then. Only the client changes: two short sentences for each part at most, with what would hurt their business most (`--short` of [`show.mjs`](../../bench/line/show.mjs)). Then a session puts it right, and it is examined as before, with the same help in its set-up.

The request of the one who corrects also changes, in what E53 showed: the sheet that says how the server is called is not rewritten. This can be seen apart, in the reading without help.

## 3. Rule, fixed now

- **The new beginning of the line holds for busy people** if the application passes at least 89 rules, which is what the interview of 38 rounds gives.
- If it passes between 70 and 88, it holds in part: what is shown has to be chosen and put in order, with what weighs most first, and the answers made easier (yes, no, a figure).
- If it passes fewer than 70, it does not hold, and the interview comes back.
- **The correction of the request works** if in the reading without help it passes at least as many rules as `idea` without help, 26.

**What the assistant expects:** 78 rules, and that the calls hold.

## 4. Limits known before

- One application, once. In another it may be otherwise.
- A model that is told to be brief chooses well what to say. A tired person does not always.

## 5. Seen while it runs, before any result (2026-12-27)

The client did not keep to it: two sentences for each part, and long ones, with 50 to 204 words and 96 on average. It is less than half of what it wrote in E53 (218), and more than a person writes on a telephone. Whatever this gives, it is for somebody who answers some 1,000 words in all, which is to speak for about seven minutes. Somebody who writes ten words for each part is not tried here.

## 6. Results (2026-12-27)

[`data/marks.csv`](data/marks.csv): each test by its number, in the two readings.

| | Rules, of 123 | Dangers, of 40 | Rules without help | Words that the client wrote | Dollars, in all |
| --- | --- | --- | --- | --- | --- |
| `idea` | 40 | 28 | 26 | None | 1.0 |
| **`idea-short`** | **65** | **25** | 8 | 959 | 2.4 |
| `idea-shown` ([E53](../E53-from-the-idea/README.md)) | 101 | 38 | 8 | 2,176 | 2.9 |
| `plain`: 8 rounds, never shown | 67 | 31 | 51 | | 1.0 |

By the rule, fewer than 70: it does not hold. The correction of the request did not work either: 8 without help, and it asked for 26. The assistant expected 78, and that the calls held. It was wrong in both.

**What it lost.** 49 tests that `idea-shown` passes, and it wins none. 16 of them are one thing: purchases that should pass are refused for their minimum. 8 more are one refusal of an instalment, that `idea` already had and that nobody corrected here. So the difference is made by few things that weigh much, and another turn of the same could give quite another number. It is one application, once.

**What it may mean, and is not shown.** A long answer says a rule and its edges. A short one says the rule, and whoever corrects fills in the edges. If that is so, it is not enough to ask for less: the short answer has to fall on an exact sentence.

