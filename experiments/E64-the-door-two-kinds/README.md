# E64: the door, for two kinds of thing only

**Not decided yet: designed on 2026-12-27, before it runs.**

| Field | Value |
| --- | --- |
| Status | `designed`, exploratory |
| Thesis | None: it chooses a piece of the line |
| Scope | Claude Code with Haiku, Next.js, the eight servers of [E62](../E62-the-door/README.md) |
| Proposed by | The assistant, on 2026-12-27. The owner has not confirmed it |
| Dates | 2026-12-27 |

## 1. Question

In E62 the door kept every server standing and lost half of what the corrections win, because its guide let those of before do things that the owner wanted to stop. If only two things go through it, a datum that the call does not bring and a step that had to be done before, does it keep the first and stop losing the second?

## 2. What is tried

The second cut of [`pieces/door`](../../bench/line/pieces/door/README.md):

- each rule says its kind, `datum` or `step`, and there is no other;
- the guide says what is refused to everybody, and the question to know which it is;
- the two addresses of whoever is in charge come made (`panel`);
- closing a rule works before anybody has met it.

One arm, `door2`, with [its request](data/request-door2.md), on the same eight servers, the same list and the same answers. It is compared with `plain` and with `door` of E62, made hours before by the same script and with the same model.

## 3. Controls

| Risk | What is done |
| --- | --- |
| One correction of each server, and two sessions never do the same | It is the great limit. In E62 the same server gave 77% and 96% with two requests that hardly differed. Only the sum of the eight is read, never one of them |
| What was written after seeing which tests failed | The assistant has seen how many and which numbers, never their content. The reader of E62 gave kinds, not rules |

## 4. Rule, fixed now

The one of E62, with its numbers. **The door goes into the line** if:

1. one server at most loses 8 tests or more;
2. the mean is at least 8 points above the start (76.8% or more), and not under `plain` (62.2%);
3. it wins at least 85% of the 46 tests that `plain` won where it did not fall;
4. in at least 6 of the 8 servers a reader finds that only a datum or a step goes through the door, that what the owner made required is asked from whoever knows the new version, and that whoever is in charge can see it and close it; or that there was nothing of that kind;
5. it costs 1.5 dollars at most.

If it fails only by the third, and by chance or not cannot be told, it is not run again on these servers: they are already too well known.

**What the assistant expects:** 82%, and the third line at its edge, between 36 and 42 of 46.
