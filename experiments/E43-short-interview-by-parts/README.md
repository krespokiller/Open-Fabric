# E43: does a short interview by parts keep what the long one brings?

**Not decided yet: designed on 2026-12-27, before it runs.**

| Field | Value |
| --- | --- |
| Status | `designed`, exploratory |
| Thesis | None |
| Scope | Haiku, simulated clients, the three large businesses of [E41](../E41-interview-by-parts/README.md) |
| Proposed by | The assistant, on 2026-12-27. The owner has not confirmed it |
| Dates | 2026-12-27 |

## 1. Question

The interview by parts takes to the order nearly twice as much of a large business, but asks between 38 and 50 rounds from the client and writes up to 15,000 words, part of them invented. How much is left with a third of the rounds?

## 2. Design

`--parts --short` of [`talk.mjs`](../../bench/line/talk.mjs), against the two arms of E41, which are not repeated:

- Two rounds to get to know the business whole, and between 3 and 6 parts instead of 3 to 10.
- For each part, one single round of questions that goes with a proposal: what the workshop understood, with its figures, what it would decide itself, and what only the client knows. The client corrects and completes. There is no other reading back.
- Each chapter holds what the client said or accepted. What the workshop decides goes apart, one line for each thing, and only what is needed to build.

The same three clients and ideas, one talk for each. A new reader, who does not know the arms, marks the three new orders **and the three of the long interview** under new names, so that the measure of the reader is the same for both.

## 3. Rule, fixed now

It is taken as the interview for large businesses if, in the three businesses:

- the points that arrive whole are at least the ones of `plain` plus 60% of what the long one gained, in the mean of the three;
- it asks at most 15 rounds in each one, and costs less than 50 cents;
- what goes against the client is not more than in the long one.

**What the assistant expects:** 12 rounds, 20 cents, and about 70% of the gain.

## 4. Limits known before

The ones of E41. The simulated client answers everything that they are asked, so a long list of questions in one message costs them nothing, and a person would tire. The words of each message are published too.
