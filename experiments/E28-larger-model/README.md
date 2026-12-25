# E28: The same tests with Sonnet

**Sonnet builds everything that it is told, and guesses little more than Haiku of what it is not told.** It met 27% of the rules left out of the brief (Haiku, 21%) and all of the rest. Its 12 services with everything told were correct, with and without a finished part. So with this model the part was not needed on these businesses, and asking the client still is.

Everything measured with a coding agent so far used Haiku. The people OpenFabric is for will bring larger models. It also says who should work at each post of [the factory](../../docs/factory.md#the-operators). This experiment asks whether the findings that the next steps rest on still hold with Claude Sonnet: that an agent does not guess what the client left out, that it builds what it is told, that a finished part takes it where it does not get alone, and that it falls into the same traps when it builds from scratch.

| Field | Value |
| --- | --- |
| Status | `reported` |
| Kind | exploratory |
| Dates | Designed 2026-12-24, before any build with Sonnet. Run on 2026-12-25 |
| Theses | None of the registry |
| Research questions | RQ3 Elicitation, RQ2 Assembly |
| Scope | Claude Code with Sonnet (`claude-sonnet-5-6`), Next.js, seven businesses already used with Haiku |
| Data | [`data/builds.csv`](data/builds.csv), [`data/rules.csv`](data/rules.csv) |

**Who decided what.** On 2026-12-24 the owner approved a repetition with Sonnet, with a cap of US$10 in total. The arms, the order and the readings are the assistant's.

## 1. Verdict per thesis

None: exploratory.

## 2. Design

The builds run in this order, one at a time. If the money ends, what is lost is the end of the list.

| Block | Arm | Businesses | Builds | With Haiku |
| --- | --- | --- | --- | --- |
| 1 | `workshop`: the brief without 12 of its rules | canteen, library, garage, campsite ([E23](../E23-what-to-ask/README.md)) | 4 | 39 of 188 omitted rules met (21%) |
| 2 | `workshop-told`: the brief and the 12 rules | the same | 4 | All the omitted rules met, 3 of 4 whole exams |
| 3 | `line`: the complete brief and a catalog with a part for this business. `workshop`: the same brief and no catalog | booking ([E18](../E18-cost-and-serious-defects/README.md)) | 4, 2 each | `line` 9 of 11 correct, `workshop` 0 of 11 |
| 4 | `workshop`, a second build | the four of block 1 | 4 | |
| 5 | `workshop`: the complete brief | stock, invoices ([E21](../E21-building-an-unseen-business/README.md)) | 4, 2 each | 0 of 8 correct |

**Money.** At most US$1 per build, and no build starts if it could take the total over US$10. A first call to see that the model answers cost US$0.03 and counts.

| Question | Reading, fixed before the runs |
| --- | --- |
| Does Sonnet guess what the client left out? (blocks 1 and 4) | **The gap stays** if it meets at most 35% of the omitted rules. **The larger model closes it** from 60%. Between the two, it is said as it is |
| Does it build what it is told? (block 2) | Yes, from 90% of the omitted rules |
| Does it still need the part? (block 3) | Yes, if both of `line` are correct and none of `workshop`. No, if both of `workshop` are. With 2 and 2 it only says where to look |
| Does it fall into the same trap alone? (block 5) | Yes, if at most 1 of 4 is correct. No, if at least 3 are |

**What the assistant expects:** 28% in blocks 1 and 4, 98% in block 2, both of `line` and one of `workshop` correct in block 3, and 1 of 4 in block 5, at three to five times the price of Haiku.

**What follows.** If the gap stays, asking the client is a station of the line whatever model the person brings. If Sonnet closes it, that station is worth less for those who can pay for the larger model, and the line has to earn its place somewhere else.

## 3. Controls

| Control | How |
| --- | --- |
| Only the model changes | The same harness, briefs, answers and exams as the runs with Haiku. The commit is the one of E27 |
| The builder does not see the exam | The repository is hidden, as in E21 and E23. In `line` the parts are in its catalog, as in E18 |
| The model is the one asked for | The harness keeps the name that Claude Code reports for each run |

## 4. Results

The 20 builds ran, all with `claude-sonnet-5-6` as the harness reports it. They cost US$6.68, and US$6.71 with the first call, of the US$10 allowed. The median is 2.8 minutes and US$0.34.

| Question | Result | Reading, by the rules above | With Haiku |
| --- | --- | --- | --- |
| Does it guess what the client left out? | **25 of 94 rules (27%).** Library 3 of 24, campsite 5 of 24, car workshop 7 of 24, canteen 10 of 22 | **The gap stays** | 39 of 188 (21%) |
| Does it build what it is told? | 47 of 47 omitted rules, 4 of 4 whole exams | **Yes** | All, and 3 of 4 whole |
| Does it still need the part? | `line` 2 of 2 correct, `workshop` 2 of 2 | **No**, with two builds on each side | 9 of 11 and 0 of 11 |
| Does it fall into the same trap alone? | 4 of 4 correct | **No** | 0 of 8 |

In the 8 services with an incomplete brief, not one rule that the brief does have was missed: 194 of 194.

**What the assistant expected:** 28%, 98%, one of `workshop` correct and 1 of 4. The first two were near. **The last two were wrong, both in the same direction:** it expected the larger model to fail from scratch as the smaller one does, and it did not fail once in 6.

**Read with care.** These businesses are small services of one server, and two builds of a kind see only what happens almost always. What it says about finished parts holds for them and not for payments with a real bank, screens or a service that lives for a year.

## 5. Deviations

**2026-12-25, before the first build.** It waits also for the arm `scratch` of [E29](../E29-idea-to-application/README.md), and not only for E27. The design, the order of the builds and the cap do not change.

## 6. Limits

- 20 builds at most, 1 or 2 per business and arm. It can show a large difference and nothing finer.
- Whether Sonnet asks better questions than Haiku is not looked at.
- The runs with Haiku are from the days before, not from the same session.
- Codex is not tried.

## 7. What changes

- **Asking the client is a station of the line whatever model the person brings.** It was the reading written before the runs, and it holds.
- **"Agents build badly, so we give them parts" is no longer a reason for OpenFabric by itself,** for small services and with a complete brief. It was the oldest reason of the project. [E29](../E29-idea-to-application/README.md) says the same on the same day with Haiku: 18 of 18 services with every rule. What can still justify a sealed part is what these exams do not ask, and [E30](../E30-chassis/README.md) is looking at the nearest piece of it.
- **The evidence points to both ends of the line:** what the client does not say, before the code, and the screens, the start-up and the life of the application, after it. The assistant proposes to put the next work there.
