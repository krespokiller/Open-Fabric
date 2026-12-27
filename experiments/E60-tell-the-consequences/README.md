# E60: tell the client what their correction stops

**No. Seven clients were told what their corrections stop, in 41 questions, and all seven confirmed everything. In five of them a reader found no choice against what the client knows. The questions were poor, and that is not repaired here.**

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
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

## 7. Results (2026-12-27)

Seven servers were asked. salon-2 was not, because the machine did not finish there. 41 questions, 41 times A, 0.05 dollars. Nothing had to be repaired, so nothing was examined again.

| Asked for | Result | Met |
| --- | --- | --- |
| lending-2 gets back 59 of its 61 tests | 0: its client confirmed the new step | no |
| In the rest, 2 tests lost at most | 0 | yes |
| 1 dollar at most | 0.05 | yes |

The assistant expected B in lending-2 and was wrong.

**Were they asked fairly?** A reader looked at the questions of five servers (marketplace-1 and payouts-2 came later and were not read):

- 20 questions for about 6 causes, when one for each cause was asked for.
- 8 of the 20 lean to one side or promise something that is not so, most of them towards A. In lending-2 the client was not told plainly that all the operations of that kind stop.
- Of the 20 choices, 17 are right by what the client knows, 3 can be defended either way and none goes against it.

So the choice in lending-2 may owe something to the question. It was not asked again with better words, because the only reason to do it would be not to like the answer.

**What it leaves.** When a client asks for something and it stops others, they mean it. The place to talk about how far a correction reaches is before making it, and that has not been tried.
