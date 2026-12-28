# E70: a stronger interviewer

**Not decided yet: designed on 2026-12-28, before any talk of this trial.**

| Field | Value |
| --- | --- |
| Status | `designed`, exploratory |
| Thesis | None: it chooses the operator of a station of the line |
| Scope | Claude Code, Next.js, servers without screens. Sonnet asks, Haiku does all the rest |
| Proposed by | The assistant, on 2026-12-28. The owner approved the money, up to 5 dollars. They had said on 2026-12-24 that the stations could have Sonnet, Haiku or Opus. The rule is the assistant's |
| Dates | 2026-12-28 |

## 1. Question

In [E69](../E69-ask-first-whom-it-binds/README.md) nearly nothing failed that was written plainly. What fails is what the talk did not bring to the paper. All the stations have been worked by Haiku until now. If only the one who talks with the client is a stronger model, does more get to the order, and is the server better?

## 2. What is tried

| | The line as it is (E68, E69) | `sonnet` |
| --- | --- | --- |
| Who asks in the talk and writes the order | Haiku | **Sonnet** |
| The sheet of questions | Haiku | Haiku |
| Who builds | Haiku | Haiku |
| The client | Haiku, put side by side with their file | The same |

The instructions are the same, word for word. The option is `--client-model` in [`talk.mjs`](../../bench/line/talk.mjs).

Six businesses, one new talk in each: courier, daycare, florist, gym, building and vet. They are compared with the marks that the arm `sheet` already has: 81.0, 95.1, 67.5 and 88.8 in E69, and in building and vet the mean of their two servers of E68, 88.5 and 50.0. Mean of the six: 78.5%.

**The other arm is not run again.** It is from the same day, with the same version of the tools, the same exams and the same instructions. In gym, four points were made plainer in what the client knows after E69; none of the tests named there failed in the server that it is compared with.

## 3. What was tried before and left out

All with Haiku, on talks that are used up. It is tuning and proves nothing. The material of garage had a point missing (see the second correction of E67), so its marks say little.

| From the same talk | Library | Canteen | Garage |
| --- | --- | --- | --- |
| The sheet of questions | 93.4% | 80.9% with the client of before | 82.2% |
| The client is read how the business will work, in some 115 sentences, and touches what is not so ([`readback.mjs`](../../bench/line/readback.mjs)) | 92.5% | 71.9% | 74.8% |
| The same, with sentences that say more, and an answer to each | 91.5% | 88.8% | 75.7% |
| The sheet and, after it, that reading | 89.6% | 78.7% | |
| The client tells cases from beginning to end, and the builder has to see them happen ([`tales.mjs`](../../bench/line/tales.mjs)) | Under way | 80.9% | Under way |

Four ways of asking, and none is clearly above the sheet.

## 4. Controls

| Risk | What is done |
| --- | --- |
| The material is at fault | The six businesses passed their control in E68 and E69: from 95.1% to 100% |
| Chance | It is large: two builds from one text differ by several tests, and two talks by much more (vet, 25.6% and 74.4%). With six pairs only a large difference is seen |
| The machine | A session in which something is killed, or that runs out of disk, is done again, whatever its result |

## 5. Rule, fixed now

Rules and hazards together, each server with its share.

1. **Sonnet stays in the talk** if the mean of the six is 6 points or more above 78.5%, and it is above in at least 4 of the 6.
2. Vet has the lowest mark to compare with and can give the whole difference by itself. The mean without it is told too, against 84.2%. If the difference is 6 points or more with it and less than 3 without it, it is said that it does not hold.
3. **The goal**, 90%, is said apart.
4. 5 dollars at most, with the 0.46 of a first talk that was made to know the price. Nothing starts from 4.60 on. If the money ends before, the pairs that are finished count, and it has to be above in two of every three.

**What the assistant expects:** 86%, a yes, and the goal no. It has been too optimistic nearly every time.
