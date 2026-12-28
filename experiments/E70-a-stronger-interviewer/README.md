# E70: a stronger interviewer

**Not taken: 69.0% when Sonnet asks and 78.5% when Haiku does, above in three of the six. Two servers collapse, and in each one nearly everything hangs from one refusal that the client had not asked for. It cost 5.55 dollars, 0.55 more than was allowed.** Designed and reported on 2026-12-28.

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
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

## 6. Result

| Business | Haiku asks | Rules | Hazards | Sonnet asks | Difference |
| --- | --- | --- | --- | --- | --- |
| Courier | 81.0% | 46 of 53 | 29 of 31 | 89.3% | +8.3 |
| Daycare | 95.1% | 49 of 54 | 27 of 28 | 92.7% | -2.4 |
| Florist | 67.5% | 36 of 53 | 24 of 30 | 72.3% | +4.8 |
| Gym | 88.8% | 24 of 52 | 9 of 28 | 41.2% | -47.5 |
| Building | 88.5% | 50 of 53 | 31 of 34 | 93.1% | +4.6 |
| Vet | 50.0% | 13 of 59 | 10 of 31 | 25.6% | -24.4 |
| **Mean** | **78.5%** | | | **69.0%** | **-9.5** |

1. **Sonnet does not stay in the talk.** The rule asked for 6 points more and 4 of the 6 above. It is 9.5 points below, and above in 3.
2. Without vet, 77.7% against 84.2%: below too.
3. **The goal of 90% is not reached.** Two of the six servers pass it, building and daycare.

The assistant expected 86% and a yes. It was wrong again, and by more than any time before.

The talk with Sonnet costs from 0.49 to 0.66 dollars, and with Haiku some 0.05.

## 7. Why the two servers collapse

A reader who may see the exams looked for the root of each fail, by putting the same faults into the reference of each exam and seeing which tests fell. The built servers were not run again. The fails come out exactly the same.

| | Gym | Vet |
| --- | --- | --- |
| Fails | 47 of 80 | 67 of 90 |
| Fails that hang from one root | **47** | **66** |
| What it is | A refusal that nobody asked for | A limit of the customers put on a person of the house too |
| Where it came in | Sonnet supposed it, the client let it pass, and it went into the order | The client said whom it was for, and the order put it on one more |
| The mark without that root, simulated | 95% | 89% |

- In vet, one of the two servers of Haiku in E68 (25.6%) had fallen for nearly the same thing. It is not a fault of Sonnet alone.
- **The material of gym has a part in it.** A sentence of what its client knows, there from the beginning, invites that supposition, and nothing in it says the opposite plainly. The four points that were made plainer on 2026-12-28 cause no fail. The mark stands as it came out.
- With the two roots out, the mean would be near 89%. **It is a simulation made after seeing the result, and not a result.** It says where to look: a mean of six hides that most servers are at 90% or near it, and that a few fall to a quarter because of one line.
- One ordinary case tried on the built server would not have shown either of the two, the reader believes. One needs two things going on at once, and the other the path of somebody of the house.

## 8. What went otherwise than written

- **The limit of 5 dollars was passed: 5.55.** The guard looked at what had been spent before each business and not at what the ones under way were still going to spend, and there were two at a time. From now on it sets aside the whole cost of a business before starting it.
- The tuning of section 3 that was under way ended so. In library the cases gave **94.3%**, with the first build lost because its session filled up three times in a row and closed; it was built again from the same order. In garage they gave 86.0%, but with the material already corrected, so it is not compared with the 82.2% of the sheet.

## 9. What follows, proposed by the assistant

1. Haiku goes on asking.
2. **Every refusal has to show who asked for it.** Before building, each line of the order that refuses something or puts a limit is put side by side with the words of the client. If they did not say it, or not for those people, it goes out.
3. The cases that the client tells go on as a candidate to take the place of the 80 questions.

## 10. Correction of 2026-12-28

Section 7 says that the material of gym has a part in the fall. It is more than a part: the author of the material has read it again, and **the point is not said plainly in what the client knows nor in the complete brief of the exam**. The exam and another rule only take it for granted. So the 47 fails of gym are not a fair measure of who asked. The sentence is there from now on.

Without gym, the mean of the other five is 74.6% when Sonnet asks and 76.4% when Haiku does, above in three of five. It is still not taken. The mark of gym stays in the table as it came out.
