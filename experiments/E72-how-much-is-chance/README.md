# E72: how much is chance

**Designed, not run yet.** Before one more change to the line is compared: the same order built four times, and the same server examined three times. It says which differences of the trials before this one could be seen at all.

| Field | Value |
| --- | --- |
| Status | `designed` |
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
