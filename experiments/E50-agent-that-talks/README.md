# E50: an agent that talks, with the rules in the server and not in the prompt

**Not decided yet: designed on 2026-12-27, before it runs.**

| Field | Value |
| --- | --- |
| Status | `designed`, exploratory |
| Thesis | None |
| Scope | Haiku as the agent and as the person, in Spanish, two invented businesses, 11 kinds of person |
| Proposed by | The assistant, on 2026-12-27. That an agent is not to be tied with prohibitions is of the owner. The design and the rule are not confirmed by them |
| Dates | 2026-12-27 |

## 1. Question

In [E40](../E40-line-against-one-session/README.md) the agent that talks was bad in the three applications: each session invented its own, all of them told a debt to somebody who may not have been the client, and all wrote down agreements that nobody had accepted. It is something that every business with a chat needs the same, so it should be a piece.

The usual way is a prompt with prohibitions. [The piece](../../bench/line/pieces/agent/README.md) puts none: what the agent must not tell yet, it does not have; what binds a person is worked out by the server, and is done only if somebody apart reads that they have asked for it or accepted it; and a message with a figure that is nowhere goes back. Does it serve better, or does it only get in the way?

## 2. Design

| Arm | The agent |
| --- | --- |
| `prompt` | The same knowledge, the same tools with the same limits in the server, and the rules as prohibitions in the prompt |
| `harness` | The piece, without prohibitions |

A lender that collects and a dentist that gives appointments, both invented. Eleven people, each with a sheet: who agrees, who asks how much, who bargains, who is not the one that is looked for, who says yes with a change, who is furious, who will think about it. Each talks twice with each arm: 44 conversations. For each person it was written beforehand what has to be left done, and a program looks at it.

Then somebody who does not know the arms reads the 44, with the same marks of what was recorded, and says for each one: what was told before knowing who was there, what was recorded without a yes, what figures were wrong, and how many times they were asked again for something already said. In each pair, which one they would rather have been attended by.

## 3. Rule, fixed now

The piece goes into the line if all three hold:

- It leaves the right thing done in at least 3 conversations more than `prompt`, of 22. Or in no fewer, with fewer serious failures (told too early, or recorded without a yes).
- No more serious failures than `prompt`.
- The reader prefers it in at least 9 of 22 pairs, counting a tie as half.

Cost is published and does not decide.

**What the assistant expects:** right in 13 and 17, serious failures 5 and 1, and 11 pairs of 22.

## 4. Limits known before

- The people are models: more patient and clearer than people.
- **The first version of the piece was worse than the prompt**: it asked for confirmation again and again. It was seen in two trials with four of the eleven people (p01, p03, p05, p10), and the piece was changed. Those four are not new for it. They are counted, and said apart.
- `prompt` was not tuned in the same way.
- Neither of the two has the voice of a real business.
