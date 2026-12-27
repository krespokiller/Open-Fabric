# E55: a machine that finds the calls that a correction broke

**Not decided yet: designed on 2026-12-27, before it runs.**

| Field | Value |
| --- | --- |
| Status | `designed`, exploratory |
| Thesis | None |
| Scope | Claude Code with Haiku, Next.js, one application of [E54](../E54-two-sentences/README.md) |
| Proposed by | The assistant, on 2026-12-27. The owner has not confirmed it |
| Dates | 2026-12-27 |

## 1. Question

To show and correct gives the best applications so far, and in all of its four corrections the session changed how the server is called, so that whoever was calling it is refused. The request was changed twice to prevent it, and it went on: in the last one the session knew it and wrote it among its decisions. A request does not hold it. Does a machine?

## 2. Design

It starts from `idea-short` of E54, whose correction asks for a header that nobody sends.

1. A session writes [`calls.mjs`](../../bench/line/requests/calls.md) **from the application before the correction** (`idea`): the calls of ordinary days, each with only what is required then.
2. [`keep.mjs`](../../bench/line/keep.mjs) runs it on the application before and after, and lists what worked and no longer does. It is a program and spends no tokens.
3. If something broke, a session puts it right with that list ([`keep.md`](../../bench/line/requests/keep.md)), and the machine runs again.

It is examined with the tests of E49 **as they are, without help in the set-up**, which is the reading that this has to change, and also with it.

## 3. Rule, fixed now

It goes into the line if all of this is so:

- without help, the application passes at least as many rules as it passed with help before this station, less 3;
- with help, it loses 3 rules at most and no danger;
- it costs 1 dollar at most.

**What the assistant expects:** that the machine finds the header, and that without help it goes from 8 rules to within 5 of what it gives with help. If the examination uses a form of a call that the application before did not have either, this cannot repair it.

## 4. Limits known before

- One application, once.
- Whoever writes the calls has read the same order as whoever built it, and may leave one out.
- The session that repairs could soften what the owner asked for. The second line of the rule looks at it.
