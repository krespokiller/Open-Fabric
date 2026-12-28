# E72: how much is chance

**The gauge is good, and what fails is in the order: of every 100 tests lost, 87 are lost in all four builds.** Two servers from the same order differ by 3.9 points of standard deviation, so a trial with four businesses sees nothing under 6.9 points and one with six nothing under 5.6. Designed and reported on 2026-12-28.

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
| Thesis | None: it qualifies the gauge and the process |
| Scope | Claude Code with Haiku, Next.js, servers without screens. Five orders of the first version of the line |
| Proposed by | The [study of what industry already solved](../../research/2026-12-what-industry-solved/README.md) (its X4), changed by the assistant. The owner asked on 2026-12-28 for no indulgence with ourselves, for engineering, and for numbers. The design and the rule are the assistant's |
| Dates | 2026-12-28 |

## 1. Question

From E65 to E71 the line was changed, or not, by means of four to ten servers, each built once. Nobody had measured how much a server moves when nothing changes. So:

1. Does the exam give the same result when it is run again on the same server?
2. How much do two servers built from the same order differ?
3. Of the tests that are lost, how many are lost in every build of the order (the order, or something that every builder does), and how many only in some (chance of the build)?
4. What is the smallest difference that a trial like the earlier ones could see?

## 2. Material

Five orders from talk and sheet: building 1 and vet 1 of [E68](../E68-a-client-who-does-not-invent/README.md); courier 1, daycare 1 and florist 1 of [E69](../E69-ask-first-whom-it-binds/README.md). They were chosen before any of this ran, for covering from 25.6% to 95.1%. Gym is out because its material changed afterwards. The order, the annex, the request, the skeleton and the model are those of the first build, byte by byte.

- **Gauge:** each first server is built again from its saved code and examined twice more. With its published result that makes three.
- **Process:** each order is built three more times. With the first, four builds.

## 3. What is measured

- *Flips of the gauge*: tests whose result is not the same in the three exams of one server.
- *Spread*: the standard deviation of the percentage inside each order, and the pooled one (15 degrees of freedom).
- *Always* and *sometimes*: a test lost in the four builds of an order, or in one to three of them. The lost tests of all the servers are divided between the two.
- *Smallest visible difference* for a trial with n businesses and one build in each arm: 2.49 × pooled deviation × √(2/n), which is 5% one-sided and a power of 80%. It is a lower limit, because a change can also suit one business and not another, and that is not measured here.

## 4. Controls

| Risk | What is done |
| --- | --- |
| The first builds were chosen for their result | The five orders were. So the first build of each is also given apart from the three new ones: if the first of the lowest was bad luck, the new ones will rise, and that is a finding |
| The exam or the machine changed since | The first servers are examined again today |
| A session is hurt by the machine | It is done again, whatever its result |
| The model behind the name changes with time | It cannot be excluded. The first builds are from 2026-12-27 and 2026-12-28 |

## 5. Rule, fixed now

1. **The gauge is good** if at most 1 of every 100 results changes between exams of the same server. If not, it is repaired before anything else.
2. **Where the work goes.** If at least half of what is lost is *always*, it goes to the order. If at least half is *sometimes*, it goes to the build, and first to building twice and reading the difference.
3. **The past.** Each comparison from E66 to E71 whose difference is under the smallest visible one gets a dated note that says that it could not decide. Their verdicts are not rewritten.
4. **The future.** No change of the line is accepted or rejected with fewer businesses and builds than this says.
5. 3 dollars at most, set aside before each session.

**What the assistant expects:** no flips of the gauge, or one or two; a pooled deviation of 5 points; 70% of what is lost, *always*; vet under 50% again in at least two of its three new builds.

## 6. Results

Fifteen new servers, all finished in one session, and ten exams of the first five. [`data/score.mjs`](data/score.mjs) computes this table from the files in `data/raw/`. The percentage is of the two exams of a business together.

| Order | First | 2 | 3 | 4 | Mean | Deviation | Tests lost always | Tests lost sometimes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| building 1 | 90.8 | 82.8 | 92.0 | 90.8 | 89.1 | 4.2 | 6 | 11 |
| vet 1 | 25.6 | 25.6 | 24.4 | 24.4 | 25.0 | 0.6 | 66 | 2 |
| courier 1 | 81.0 | 85.7 | 83.3 | 81.0 | 82.7 | 2.3 | 9 | 13 |
| daycare 1 | 95.1 | 79.3 | 93.9 | 89.0 | 89.3 | 7.2 | 4 | 18 |
| florist 1 | 67.5 | 66.3 | 65.1 | 66.3 | 66.3 | 1.0 | 27 | 3 |

- **Gauge.** 2 of 426 results changed in three exams of the same server (0.5%), one in vet and one in courier. None changed between the two exams of the same day.
- **Process.** Pooled deviation: 3.9 points, with 15 degrees of freedom. Its 95% interval goes from 2.9 to 6.1.
- **What is lost.** Counting each loss of the 20 servers: 448 *always* and 65 *sometimes*, 87.3%.
- **First builds against new ones.** 72.0% and 70.0%. The lowest did not rise and the highest came down a little: choosing them for their result had a small effect.

| Businesses, one build in each arm | 3 | 4 | 6 | 8 | 10 | 16 |
| --- | --- | --- | --- | --- | --- | --- |
| Smallest visible difference, points | 8.0 | 6.9 | 5.6 | 4.9 | 4.4 | 3.4 |

The fifteen sessions add up to $2.09, from 6 to 17 minutes each.

## 7. Verdict

1. **The gauge is good**: 0.5 of every 100, where 1 was allowed.
2. **The work goes to the order.** 87.3% of what is lost is lost always. Building twice and reading the difference would find, at most, the other 13%.
3. **The past.** E66, E69 and E71 have differences under the visible one and get their note. E67 (11.1 points with six pairs), E68 (9.7 with six) and E70 (9.5 below, with six) are over it.
4. **The future.** A trial of the line uses six businesses or more, and its rule cannot ask for less than the difference that its size can see.

The assistant expected one or two flips, a deviation of 5 points, 70% *always* and vet under 50% again in two of three. It was right about the gauge and vet, and short about how much comes from the order.

## 8. What it says, and what it does not

- **Vet weighs more than half.** It gives 264 of the 448 losses that are *always*. This was looked at afterwards: without vet the share is 184 of 243, 75.7%. The verdict is the same.
- **The deviation is not one number.** It goes from 0.6 in vet to 7.2 in daycare. The pooled one is good for planning a trial with several businesses, not for judging one server. In daycare one build lost 13 tests that the first had passed.
- **A good server can come out of luck.** The 95.1% of daycare, which was among the best of the line, is the highest of four, with a mean of 89.3%.
- *Always* has two causes that this trial does not separate: that the order lacks it or says it wrongly, and that this model always reads it the same way. The orders that say everything gave 95 to 100% with the same model, which points to the first.
- **The visible difference is a lower limit.** A change can suit one business and not another, and that is not in it.
- E66 and E71 correct a server and compare it with itself, so the chance of building does not enter whole in them. For those two the figure is a guide and not a bound.
- One model, one stack, servers without screens, five orders.

## 9. Correction of 2026-12-29: the day of the week

A reader who looked for what still fails in vet found that its exam gives other results on other days of the week when a server carries its main fault: in a simulation, 42 tests fail on a Monday and 57 on a Tuesday. All the exams of this trial ran on the same Monday, so *the gauge is good* holds for exams of the same day, and nothing here says how it does from one day to another. The first exam of vet, from another day, gave one test of difference and not fifteen, so it does not always show. From now on, what is compared is examined on the same day. The verdict stays as it was written.
