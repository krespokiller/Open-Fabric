# E60: tell the client what their correction stops

**Not decided yet: designed on 2026-12-27, before it runs.**

| Field | Value |
| --- | --- |
| Status | `designed`, exploratory |
| Thesis | None: it chooses a station of the line |
| Scope | Claude Code with Haiku, Next.js, the servers of [E59](../E59-calls-other-businesses/README.md) where something is still refused, a simulated client |
| Proposed by | The assistant, on 2026-12-27. The owner has not confirmed it |
| Dates | 2026-12-27 |

## 1. Question

In E59 the machine of the calls found what a correction had broken in lending-2, and the repair left it refused: the client had asked for it in their own words. A reader who did not design this (a session of another model) compared those words with the private file of the client. In lending-2 the file has that step as part of how things happen, and does not say that nothing goes on without it: the client was stricter when answering than in what they know. In the other three servers read, what is left refused is in the file as it was said.

Nobody told the client what their words would stop. If they are told, do they choose what is so in their business?

## 2. What was known when this was written

Four servers of E59 were examined, and the reader's two reports, which name no rule. The other four were running. The assistant has read neither the calls, nor what the client said, nor the questions.

## 3. Design

On each server of E59 where the machine still finds a refused call after the repair:

1. **The questions** ([`consequences.mjs`](../../bench/line/consequences.mjs)). A model writes, for each cause, what people do today, what will happen to them and two ways out: A, it is refused, or B, it goes on and what is missing is noted. No technical word, and it may not say which it prefers.
2. **The client chooses** a letter for each, with 15 words more at most.
3. **The repair** ([request](../../bench/line/requests/consequences.md)), only if there is a B.
4. The machine of the calls, and the exams, again.

## 4. Controls

| Risk | What is done |
| --- | --- |
| The client says B to everything, because it sounds easier | The servers where the refusal is in their file: there the right answer is A, and choosing B loses tests |
| The question leans to one side | A reader who does not know the result looks at the questions, for that only |
| It is made to fix one server already seen | It is: lending-2 is where the idea comes from. Whether it is a station is decided by a business that has not been seen |

## 5. Rule, fixed now

**It goes on to be tried in new businesses** if the three are met:

1. lending-2 gets back at least 59 of the 61 tests that the correction lost.
2. In the rest, all together, at most 2 tests that passed after E59 are lost.
3. It costs 1 dollar at most.

It does not enter the line by this experiment alone, whatever it gives.

**What the assistant expects:** that the client chooses B in lending-2 and A in the rest, and that the three are met. The doubt is the first: a simulated client that has already said something tends to say it again.

## 6. Limits known before

- One server decides the first line.
- The client chooses between two ways out written by a model. A third one that they would have preferred does not appear.
