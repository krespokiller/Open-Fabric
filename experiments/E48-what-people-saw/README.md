# E48: does a session put right what people saw on the screens?

**Not decided yet: designed on 2026-12-27, before it runs.**

| Field | Value |
| --- | --- |
| Status | `designed`, exploratory |
| Thesis | None |
| Scope | Claude Code with Haiku, the application of [E47](../E47-simple-screens/README.md), Next.js |
| Proposed by | The assistant, on 2026-12-27. The owner has not confirmed it |
| Dates | 2026-12-27 |

## 1. Question

In a workshop, what the inspection sends back is touched up and goes on. The line has one that breaks and repairs the server ([E46](../E46-break-and-repair/README.md)) and nothing alike for the screens. If a session receives what people said when they looked, does it put it right without spoiling what was well?

## 2. Design

`touched` begins from `simple`, with the pieces as they were left after E47, the request [`touch.md`](../../bench/line/requests/touch.md), and [`SEEN.md`](data/SEEN.md): ten points that the two readers of E47 and the assistant saw. One session.

Two new readers compare it with `pieces`, the best version until now, with the same people, movements and pictures as in E45 and E47. They do not know which is which.

## 3. Rule, fixed now

The station stays in the line, with the new pieces, if all of these hold:

- both readers prefer `touched` over `pieces` in at least 70% of the pairs;
- at least 8 of the 10 points are put right, or left with a reason, seen by the assistant in the pictures and in use;
- the exam of the server does not lose anything that passed (89 of 92);
- it costs less than 0.80 dollars.

**What the assistant expects:** 75% of the pairs, 9 points, 0.60 dollars.

## 4. Limits known before

- The points come from the same six screens that are judged afterwards. It says whether it corrects what it is told, and not whether the rest of the application is well.
- One application and one session. The readers are models that look at pictures.
