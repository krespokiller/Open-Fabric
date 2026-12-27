# E58: a short talk before, and marks after

**Not decided yet: designed on 2026-12-27, before it runs.**

| Field | Value |
| --- | --- |
| Status | `designed`, exploratory |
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
