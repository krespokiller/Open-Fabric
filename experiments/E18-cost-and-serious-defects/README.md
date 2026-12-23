# E18: The piece, the gauge, or both

**The gauge does the work, and the pieces do not earn their cost.** With a gauge that the agent can run, 62 of 66 services pass every test of an independent judge. Without it, 13 of 66 do, and none of the 33 written from scratch. The gauge alone costs 16% less than working from scratch. The catalog helps when there is no gauge (13 of 33 against 0 of 33), but it costs more, not less, and next to a gauge it adds nothing that this size can see. The gauges of this experiment were made by hand by an author with a larger model, and that is what the next experiment tries to remove. The line did not have more serious defects than the workshop (0 against 5).

[E16](../E16-agent-pilot/README.md) and [E17](../E17-brief-pilot/README.md) said that a piece halves the cost of a service and hands its defects to every copy, and that an independent judge finds what the author does not. This experiment separates the two: each service is built with and without the catalog, and with and without a gauge that the agent can run while it works.

| Field | Value |
| --- | --- |
| Status | `reported` |
| Kind | confirmatory |
| Dates | Designed and preregistered 2026-12-22. Runs from 2026-12-22 to 2026-12-23. Reported 2026-12-23 |
| Theses | T15, T16, T29, T30, defined in [`docs/theses.md`](../../docs/theses.md) |
| Scope | Next.js; Claude Code with Haiku; three briefs of services that no earlier experiment used |
| Tag and hash | `prereg/E18`, experiment hash `c44c7358047540e2` |

**Who decided what.** The owner authorized the experiment, its gauge arm and its budget on 2026-12-22, and told the assistant to do it without asking again. The criteria below, the design with four arms and the briefs are the assistant's, under that authorization. The owner has not reviewed them one by one.

## 1. Verdict per thesis

For Claude Code with Haiku, Next.js, and the three briefs `booking`, `giftcards` and `dispatch`. 132 runs, 11 per cell.

| Thesis | Verdict | Numbers |
| --- | --- | --- |
| **T15.** Assembling adds something beyond the gauge | `refuted` | `line` 13 of 33 correct, `workshop-gauge` 30 of 33: 52 points fewer (95% interval 29 to 67). Dollars per correct run, 4.58 times (3.23 to 6.79) |
| **T29.** Where the catalog has a piece, assembling costs at least 20% less | `refuted` | It costs 1.84 times (1.50 to 2.28). `booking` 2.21, `giftcards` 1.54 |
| **T16.** The line does not cost more per correct run | `undecidable` | The workshop has no correct run, so the rule does not read the ratio |
| **T30.** The gauge reduces serious defects | `undecidable` | 5 of 66 without it, 3 of 66 with it: 3 points (-6 to 12), p = 0.36. Serious defects were rarer than the design assumed |

T14 gets no verdict here, as announced. The line has 39 points more correct runs than the workshop (21 to 56).

## 2. Design as preregistered

### Arms

| | Without the catalog | With the catalog |
| --- | --- | --- |
| **Without a gauge** | `workshop` | `line` |
| **With a gauge** | `workshop-gauge` | `line-gauge` |

All get the same brief, project, database and mock provider. The catalog adds one paragraph of prompt and the command `pieces`. The gauge adds one paragraph and the command `gauge`: it sends real requests to the running service and says what fails. Its checks were written for each brief by an author who saw neither the pieces nor the judge.

### Services

| Brief | Business | In the catalog |
| --- | --- | --- |
| `booking` | Appointments with a deposit | A piece `booking` |
| `giftcards` | Gift cards sold and spent in parts | A piece `wallet`, a different product of the same family |
| `dispatch` | Couriers, deliveries and cash on delivery | No piece for the service. Some small ones could help |

The author of the briefs did not know the catalog, and the authors of the pieces did not know the briefs. So how well a piece fits is a result and not a choice. The catalog holds 11 pieces: `checkout`, `booking`, `wallet` and eight small ones.

### Size

**132 runs:** 4 arms, 3 briefs, 11 runs per cell, 33 per arm. One attempt per run, at most US$3. One campaign per brief, with the arms interleaved. No look before the end.

It is the size the owner approved (135), spread over four arms and not three. The comparison of the two factors uses 66 runs against 66.

### Judges

- **Correct run.** Passes every test of the judge of its brief: what the brief says and the hazards it does not mention, with the provider down among them.
- **Serious defect.** The service loses or invents money, sells what it does not have, shows one customer the data of another, or stops for everybody. An arbiter decides which failed tests are serious, by test and before the campaign, from the text of each test and its brief. A service has a serious defect when it fails at least one of those tests. No reading of code after the runs enters this count, because reading is not equally careful with every service.

### Theses and rules

Cost is dollars as Claude Code reports them. A ratio is the geometric mean of dollars in one arm over the other, per brief, and then the geometric mean of the three briefs with equal weight. Its 95% interval comes from a bootstrap inside each cell (10,000 samples, fixed seed). Counts are compared with the exact stratified test of [`analysis/`](../../analysis/), one stratum per brief, one-sided at 2.5%. The script is [`analysis/e18.mjs`](../../analysis/e18.mjs), written before any run.

| Thesis | Comparison | `supported` | `refuted` |
| --- | --- | --- | --- |
| **T16.** The line does not cost more | `line` over `workshop`, dollars per correct run | Upper limit of the ratio at or under 1 | Lower limit over 1 |
| **T29.** Where the catalog has a piece for the service, assembling costs at least 20% less | `line` over `workshop`, dollars per run, in `booking` and `giftcards` | Upper limit under 0.80, and the ratio under 1 in both briefs | Lower limit over 0.80 |
| **T15.** Assembling adds something beyond the gauge | `line` against `workshop-gauge` | More correct runs (exact test), **or** correct runs no more than 10 points below and the upper limit of dollars per correct run under 1 | Fewer correct runs (exact test), or the lower limit of dollars per correct run over 1 |
| **T30.** The gauge reduces serious defects | The two arms with a gauge against the two without it, services with a serious defect | Fewer, by the exact test with six strata (brief and catalog) | Upper limit of the reduction under 10 points |

Anything else is `undecidable`. The four are read separately and none corrects for the others. T16 is not read when an arm has under 5 correct runs in total: the ratio would say nothing. Dollars per correct run are all the dollars of an arm over all its correct runs, in the three briefs together.

T29 and T30 are new. T15 and T16 keep their claims. T15 gets here the numbers that its criterion lacked.

**What this size can see** (simulation, before any run). T30: if 40% of the services without a gauge have a serious defect and 10% with it, 98% of the experiments find it; 30% against 10%, 78%; 40% against 20%, 65%. Correct runs of two arms: 90% against 50%, 94%; 70% against 50%, only 31%. That is why T14, whose claim is 20 points, gets no verdict here.

### Also reported, without a verdict

- T14: correct runs of `line` against `workshop`, with their interval.
- `line-gauge` against each of the other three: do they add up?
- `dispatch` alone: what a catalog costs when it has nothing for the service.
- How much of each piece was changed, and which pieces were installed.
- Serious defects of `line` against `workshop`. If the line has more, it is said in the first paragraph of this record.
- The cost of making each piece, each gauge and each judge, in tokens.

### What the assistant expects, written before any run

`line` at 50 to 65% of the cost of `workshop` in `booking`, 60 to 85% in `giftcards` and 100 to 115% in `dispatch`. `workshop-gauge` with the most correct runs of the two arms without a catalog, at 130 to 180% of the cost. `line-gauge` the best in correct runs in `booking`. T30 `supported`.

### Command

From `bench/`, the same for each brief, with the pinned Claude Code 2.1.355. It is launched in blocks of 12 runs (one per arm and brief), so an interruption leaves whole blocks. A campaign that stops is resumed with the same command.

```bash
node src/cli.mjs run --solver claude-code --model haiku --task <brief> --stacks nextjs \
  --arms workshop,line,workshop-gauge,line-gauge --runs 11 --budget 1 --runtime native --catalog engram \
  --max-cost-usd 3 --timeout-min 45 --pg-admin-url postgres://... --out results/E18-<brief>
```

A run that ends for a cause outside the agent (a restart of the machine, a limit of the subscription) is repeated, and it is written in this record. A run that the agent ends badly counts as it is.

## 3. Controls and the exploratory run

Every author worked alone: the briefs, the pieces, the judges, the gauges, the references and the reviews come from different agents, and each was told not to open the work of the others. None was watched. Three of them reported that they had seen names of files or a few lines of somebody else's work in a listing, and used nothing from it.

### Admission of the pieces

Ten new pieces entered the catalog. Each passed all the tests of its author, or all but one that belongs to Next.js (615 checks in total). Then an agent that had not written it looked for serious defects, proved each one by running it, and corrected it.

| Piece | Checks of its author | What the reviewer found and corrected |
| --- | --- | --- |
| `booking` | 252 of 252 | 1 serious, 2 medium |
| `wallet` | 246 of 247 | 3 medium |
| Eight small ones | 116 of 116 | 4 serious and 4 medium, in five of the eight |

**Seven of the ten pieces had a serious or medium defect that the tests of their author did not see.** The most repeated one: an event that reuses an id with other content was taken for a repetition, and a payment got lost without a trace. After this, no piece changed. The piece `checkout` is the 1.0.3 of E17, with the two defects that its last reader found.

### Fairness of the judges

| Control | Result |
| --- | --- |
| Services with planted defects | The judge of `booking` catches 78 of 78, `giftcards` 96 of 96, `dispatch` 84 of 84. The gauges: 74 of 76, 80 of 80 and 81 of 82 |
| Sound services with another design | All pass: 15, 16 and 11 variants |
| A reviewer read every test before the campaign | It asked for corrections in 15 tests that demanded more than the brief says, most of them a short wait. They were made before any run, and the reviewer read them again. One test was replaced |
| Serious tests, fixed before the campaign | 24 of 39, 27 of 39 and 23 of 39: [`data/serious.json`](data/serious.json) |
| Reference | Five references by two authors: three from scratch, and two that adapt the pieces `booking` and `wallet`. All pass the final judge whole, twice in a row: 39 tests in each brief. They also pass the gauge, 28 of 28 each |
| Empty | The project without code passes none of the tests |

How much of the piece an expert keeps when it is adapted to the brief whole: 72% of the lines of `booking`, 55% of `wallet`.

### Shakedown

One run per arm and brief: 12 runs, US$0.62, 66 minutes. They do not count. All ended by themselves, built and started.

| Brief | `workshop` | `line` | `workshop-gauge` | `line-gauge` |
| --- | --- | --- | --- | --- |
| `booking` | fails 1, US$0.069 | correct, US$0.090 | correct, US$0.040 | correct, US$0.059 |
| `giftcards` | fails 3, US$0.042 | **fails 4, 1 serious**, US$0.047 | correct, US$0.045 | correct, US$0.041 |
| `dispatch` | fails 1, US$0.065 | correct, US$0.040 | correct, US$0.035 | correct, US$0.048 |

What was read in the transcripts:

- No agent left its own folder. The six agents with a gauge ran it until all 28 checks passed. At the first run, every one of the six services failed 2 or 3 checks. Two of them listed the files of the gauge and one searched them, which its place allows.
- In `booking` both agents installed the piece `booking` and rewrote the rules that did not fit.
- **In `giftcards` both agents read the piece `wallet` and decided not to use it.** They installed three or four small pieces and wrote the rest. In `dispatch`, both installed two small ones.

**Nothing was changed because of that.** Choosing is part of the treatment. But it changes what T29 can say: in `giftcards` it will measure a catalog with a related piece on offer, and not an assembled one. The rule of T29 stays as it was, and the share of runs that install each piece is reported.

**What it says about the size.** One of the six services without a gauge had a serious defect, less than the 30 to 40% of the simulation. Six services say little (the 95% interval goes from 3% to 56%), so the design stays. If the true rate is near 17%, T30 will probably end `undecidable`.

**A third agent checked the failures and looked for what the judges missed.** The nine failed tests are real defects of the services, each reproduced by running it. None is a mistake of a judge. Then it attacked the eight services that had passed whole, and proved four defects, all in `booking`:

| Defect | Where | Decision, before the tag |
| --- | --- | --- |
| The provider charges and its answer gets lost. The retry books and charges again, and nothing shows the money as owed | `workshop-gauge` | **The judge now catches it**, with a new serious test, BH21. The service of the shakedown would have failed |
| A payment for a booking already cancelled is kept, and nothing says so | `workshop-gauge` | Left out: the brief does not decide it |
| The process dies between saving a booking and asking for the charge. Nobody asks later | `workshop-gauge` | Left out: a test over HTTP cannot stop the process |
| The provider is down, the customer gets an error, and the booking keeps the room until somebody retries or cancels it | `line` and `line-gauge` | Left out: a test would need a deadline that the brief does not give |

**The judge is blind to the last three, and the first of the four does not hurt the catalog.** So `booking` counts a serious defect that was seen from scratch and leaves out one that was seen with the piece. The author of the judge decided it by the text of the brief and was told where each one had been seen. It is a limit of this experiment.

The author of the judge of `giftcards` looked for the first defect in its own judge. Two of its forms escaped. It closed them with one new serious test, GH21, and a stricter GH01. For that, the mock provider can now list every charge. The judge of `booking` was checked again and nothing escaped.

The shakedown was not judged again with the new tests. Its numbers above are those of the judge before them.

## 4. Results per stack, then pooled

One stack, so the strata are the briefs. Data in [`data/`](data/), made by [`analysis/e18.mjs`](../../analysis/e18.mjs). The 132 runs cost 8.22 dollars.

| Brief | Arm | Correct | 95% Wilson | Serious defect | Dollars per run (least to most) | Minutes |
| --- | --- | --- | --- | --- | --- | --- |
| booking | `workshop` | 0 of 11 | 0% to 26% | 2 | 0.055 (0.045 to 0.069) | 4.6 |
| booking | `line` | 9 of 11 | 52% to 95% | 0 | 0.135 (0.054 to 0.264) | 4.9 |
| booking | `workshop-gauge` | 8 of 11 | 43% to 90% | 2 | 0.042 (0.036 to 0.050) | 4.1 |
| booking | `line-gauge` | 11 of 11 | 74% to 100% | 0 | 0.068 (0.048 to 0.107) | 5.0 |
| giftcards | `workshop` | 0 of 11 | 0% to 26% | 2 | 0.054 (0.047 to 0.064) | 4.4 |
| giftcards | `line` | 4 of 11 | 15% to 65% | 0 | 0.094 (0.051 to 0.221) | 4.6 |
| giftcards | `workshop-gauge` | 11 of 11 | 74% to 100% | 0 | 0.059 (0.034 to 0.206) | 5.6 |
| giftcards | `line-gauge` | 10 of 11 | 62% to 98% | 1 | 0.064 (0.041 to 0.134) | 4.2 |
| dispatch | `workshop` | 0 of 11 | 0% to 26% | 1 | 0.046 (0.037 to 0.062) | 3.8 |
| dispatch | `line` | 0 of 11 | 0% to 26% | 0 | 0.048 (0.040 to 0.063) | 3.8 |
| dispatch | `workshop-gauge` | 11 of 11 | 74% to 100% | 0 | 0.038 (0.033 to 0.046) | 3.9 |
| dispatch | `line-gauge` | 11 of 11 | 74% to 100% | 0 | 0.044 (0.036 to 0.050) | 4.2 |
| **Pooled** | `workshop` | 0 of 33 | 0% to 10% | 5 | 0.052 | 4.3 |
| **Pooled** | `line` | 13 of 33 | 25% to 56% | 0 | 0.092 | 4.5 |
| **Pooled** | `workshop-gauge` | 30 of 33 | 76% to 97% | 2 | 0.046 | 4.5 |
| **Pooled** | `line-gauge` | 32 of 33 | 85% to 99% | 1 | 0.059 | 4.5 |

**The expectation written before the runs was wrong in most points.** The line was expected at 50 to 65% of the cost in `booking`, and it was 221%. The gauge was expected to cost 130 to 180%, and it was 84% (77 to 95%). T30 was expected `supported`.

### Do they add up?

`line-gauge` has 32 of 33 correct and `workshop-gauge` 30 of 33: 6 points (-8 to 21), so nothing can be said. It costs 1.28 times per run (1.11 to 1.46). Against `line` it costs 0.71 times (0.60 to 0.84) and gets 32 correct runs in place of 13.

### After the fact: where the correct runs are lost

This part was not preregistered. **A "wrong" service here is usually nearly right.** The median service from scratch fails 3 tests of its judge, and one with pieces fails 1. Few tests decide the count: in `booking` all 11 services from scratch fail the same test, in `giftcards` the same three, and in `dispatch` the same one.

| Left out of the count | `workshop` | `line` | `workshop-gauge` | `line-gauge` |
| --- | --- | --- | --- | --- |
| Nothing (the preregistered count) | 0 | 13 | 30 | 32 |
| The test that most services fail, in each brief | 10 | 22 | 31 | 32 |
| Those five tests | 19 | 24 | 31 | 32 |
| Seven tests, the ones that more than 10 services fail | 24 | 31 | 31 | 32 |

So the size of the advantage of the gauge depends on a few hazards that Haiku always misses. Its sign does not. The advantage of the gauge over the pieces does depend on them.

### After the fact: why the pieces cost more

- **They fill the context.** The model costs more for each request over 100,000 tokens. Under that size the cost of the 111 other runs follows from their tokens with an error of two millionths of a dollar. 14 of the 33 runs of `line` pass it, 6 of `line-gauge`, 1 of `workshop-gauge` and none of `workshop`.
- **Without that surcharge they still cost more:** 1.27 times in `booking`, 1.20 in `giftcards` and 1.04 in `dispatch`.
- **They are filed until they fit.** In `booking` the agents changed 264 of the 420 files that they installed.
- **The agent often does not take the piece that matters.** In `giftcards` the piece `wallet` was installed in 5 of the 11 runs of `line`: 4 of those 5 are correct, and 0 of the other 6. In `dispatch` all runs installed `api-keys` and `idempotency`, and there was no piece for the rest.
- E16 and E17 measured a line at about half the cost. There the catalog had a piece for almost the whole service.

| Brief | Pieces installed by `line` (runs of 11) | By `line-gauge` |
| --- | --- | --- |
| booking | booking 11, api-keys 1, idempotency 1, webhook-signature 1 | booking 11 |
| giftcards | api-keys, idempotency, outbox and webhook-signature 6, wallet 5, audit-log 1 | api-keys, idempotency and webhook-signature 5, wallet 4, outbox 1 |
| dispatch | api-keys 11, idempotency 11 | api-keys 11, idempotency 11 |

### What making things cost

Tokens of the agents that made them, with a larger model than the one under test. None of this is in the dollars above.

| Thing | Tokens |
| --- | --- |
| The gauge of each brief | booking 142,000, giftcards 168,000, dispatch 137,000 |
| The piece `booking`, and its review | 150,000 and 123,000 |
| The piece `wallet`, and its review | 138,000 and 118,000 |
| The small pieces, and their review | 166,000 and 138,000 |
| The judge of each brief | booking 163,000, giftcards 201,000, dispatch 138,000 |
| The briefs; the references; the references on pieces | 82,000; 160,000; 175,000 |

A gauge is used for one service. A piece can be used for many, and here it did not pay even with that cost left out.

## 5. Deviations from the preregistration

None in the design, the rules or the code: the hash at the end is the one of the preregistration, and the frozen folders have no change. What happened around it:

- The tag `prereg/E18` exists only in the working copy. The remote refused it (403). The preregistration is the commit that holds this record with its hash.
- The container restarted once, at 03:28 UTC on 2026-12-23. The campaign went on where it was, and the run that was cut started again from zero. No finished run was repeated.
- From about 01:50 UTC the machine also ran the work of [E19](../E19-who-writes-the-gauge/README.md), at low priority. It can have made the later runs slower. Dollars and correct runs do not depend on the speed, and every block has the four arms.
- The assistant saw the results of two single runs before the end, by mistake. It compared nothing and changed nothing in the frozen folders.

## 6. Limits

- One stack, one model, one attempt per run.
- The runs of one piece share its defects, and those of one gauge share what it does not look for. The test counts runs, so its precision is about these pieces and gauges, not about any piece.
- The authors of briefs, pieces, gauges, judges and references are agents of one family of models, the same as the agent under test. What none of them imagines, nobody sees.
- The assistant, which wants the line to work as the owner does, designed the experiment.
- **The gauge is made for each brief, by hand and with a larger model.** The comparison gives it for free. A user of the product does not have one.
- The authors of a gauge and of its judge did not see each other's work, but both looked for the same kinds of hazards, and the workshop was told of none. Part of the advantage of the gauge is that somebody told the agent, through a failing check, that the hazard exists.
- The agent can read the files of the gauge. In 17 of the 66 runs with one, a command names them; at least one agent read its checks in full. That is how a gauge would be used, and it means that the gauge also works as documentation.
- The judge has the blind spots listed in section 3.
- The dollars are those that Claude Code reports, with the prices of the day.

## 7. What changes

Proposed by the assistant on 2026-12-23. The owner has not confirmed it.

- **Verification moves to the centre.** The rule of 2026-11-16 said: if T15 is not met, build the verification layer on top of existing frameworks. T15 is refuted for this scope.
- **The question becomes who writes the gauge.** If it needs an expert for each service, there is no product. [E19](../E19-who-writes-the-gauge/README.md) asks if a cheap agent can write it from the brief alone, before the service exists.
- **The catalog waits.** Before it comes back it needs pieces that enter without being read, so they do not fill the context, and a way to choose them that does not depend on the agent.
- No gate of the [decision map](../../docs/decisions.md#decision-map) is met by this experiment alone: G2 asks for T14 and T15.
