# E58: a short talk before, and marks after

**By its rule, no: 87 of 123 rules, and it asked for 89.** It is the best that has been had from a client who writes little (697 words, after 8 rounds), 20 rules more than without showing it. As was fixed before: no way of asking little is enough yet for a business of this size, and it has to be said so to whoever uses it.

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
| Thesis | None |
| Scope | Claude Code with Haiku, Next.js, the large application of [E49](../E49-one-builder/README.md), a simulated client |
| Proposed by | The assistant, on 2026-12-27. The owner has not confirmed it |
| Dates | 2026-12-27 |

## 1. Question

To mark the sentences that are wrong costs the client little, and misses what is not on the page ([E56](../E56-mark-what-is-wrong/README.md)). To talk brings out what no page says. Do 8 rounds before and the marks after, together, give what the client who writes a lot gives?

## 2. Design

It starts from `plain` of E49, that was built from an interview of 8 rounds, and from the ten parts that were written of it in [E52](../E52-show-it-built/README.md). The client marks (`--marks`), a session puts it right with the request of today, and it is examined as before, with and without help in the set-up.

It is compared with `plain-shown` of E52: the same application and the same parts, with a client who wrote 1,557 words, 96 rules.

## 3. Rule, fixed now

- **This is the beginning of the line** (talk 8 rounds, build, show, mark, correct) if it passes at least 89 rules with help and no fewer dangers than `plain` (31).
- If it passes fewer, no way of asking little is enough yet for a business of this size, and it is said so to whoever uses it.

**What the assistant expects:** 86 rules.

## 4. Limits known before

- One application, once.
- The request that corrects changed after E52, in what it says of the calls. So the two are not equal in everything.

## 5. Results (2026-12-27)

[`data/marks.csv`](data/marks.csv): each test by its number.

| | What the client writes when it is shown | Rules, of 123 | Dangers, of 40 | Rules without help |
| --- | --- | --- | --- | --- |
| `plain`: 8 rounds | Nothing | 67 | 31 | 51 |
| **`plain-marks`** | **697 words, on the sentences that are wrong** | **87** | **31** | 28 |
| `plain-shown` ([E52](../E52-show-it-built/README.md)) | 1,557 words | 96 | 32 | 8 |
| `idea-marks`: no talk ([E56](../E56-mark-what-is-wrong/README.md)) | 738 words | 72 | 32 | 56 |
| `idea-shown`: no talk ([E53](../E53-from-the-idea/README.md)) | 2,176 words | 101 | 38 | 8 |

It wins 22 tests over `plain` and loses 2 (`t054`, `h32`). The dangers are as many as before, 31, and the rule asked for that. The assistant expected 86.

- **The talk is worth it for whoever writes little**: 87 with it and 72 without it, for about the same words of marks. For whoever writes a lot it added nothing (96 and 101). One application of each: the direction is what can be believed, and not the figures.
- **Two rules away is within what one thing misunderstood weighs here**, as was seen in E54. The rule was fixed and it is not met.
- **The builder asked for more than it was told, again.** Without help it falls from 51 to 28, because the office can no longer approve anybody without two photographs. The owner had said of the photographs that the builder should decide, and it decided to refuse. The machine of the calls ([E57](../E57-calls-that-hold-again/README.md)) was not run here: the money that the owner gave for this application, 20 dollars, is spent (19.3 in sessions and some cents in clients).

## 6. What the seven applications say together

1. Whoever builds does almost all that is said, and what is not said is what fails.
2. To show what was built brings out more than to ask before building.
3. What the client writes is what decides. With some 700 words they get 87 at most, and with 2,000, about 100.
4. Whoever corrects asks for more than what was said, and breaks whoever was already calling. A program finds it, and an instruction does not prevent it.

All of it is one business, one simulated client and one application for each arm. The next step is other businesses.
