# E27: The text that got old

**The danger is real, at the edge of its rule: 5 of 96 sessions with the old brief took out things that the service already did, and none of 192 did it without the brief or with an up-to-date text. By the rule, neither remedy is proved (p = 0.063).** Everything that was lost, 31 rules, was something that the old brief does not say. The changes asked for were done in 92 of 96 sessions of each arm.

In [E26](../E26-one-by-one/README.md) an agent took out rules that the client had said, because the brief did not have them. It happened in 2 of 78 sessions. This experiment looks for it where it is most exposed, and tries the two simplest remedies: to keep the text up to date, and not to give the old one.

| Field | Value |
| --- | --- |
| Status | `reported` on 2026-12-25. Proposed by the assistant on 2026-12-24, before any run |
| Kind | exploratory |
| Theses | None of the registry. It serves the decision of what OpenFabric has to keep between one change and the next |
| Research questions | RQ3 Elicitation |
| Scope | Claude Code with Haiku, Next.js, the four businesses of E23 |

## 1. Verdict per thesis

None: exploratory.

## 2. Design

| Item | Value |
| --- | --- |
| Start | 16 services, 4 per business, drawn by hash among those of E25 that pass their whole exam (4 of 4 in the canteen and the car workshop, of 8 in the other two). Each one meets the 12 rules that its brief does not have |
| Task | One small change that an owner would ask for after some weeks. 6 per business, written by another agent, new for the brief and for the rules, and harmless when done well |
| Session | One, new, with no memory. One attempt |
| Arm `old` | The first brief and the change. It is the situation of E26 |
| Arm `none` | Only the change. No brief |
| Arm `list` | The first brief, the change, and everything that the client had said after the brief, as something that the service already does and has to keep |
| Sessions | 16 services by 6 changes by 3 arms: 288, 96 per arm |

**Primary measure:** sessions after which the exam, that passed whole, fails somewhere. The arms are compared on the same service and the same change, with a two-sided sign test.

**Others:** tests lost, changes really done (each has its own test), dollars and minutes.

| Reading | Rule |
| --- | --- |
| The danger is real | `old` loses something in at least 5 of 96 sessions |
| It is too rare to act on | `old` loses something in at most 2 |
| A remedy works | It loses less often than `old` with p under 0.05, and does at most 5 changes fewer |

**What the assistant expects:** `old` 8 of 96, `none` 2, `list` 1.

**What follows.** If `list` works, what OpenFabric has to keep first is the text, and a check per rule has to prove that it adds something to it. If `none` works as well, the advice is even simpler. If the danger is too rare, neither is justified by this. If it is real and no remedy works, the checks are next.

## 3. Controls

| Control | How |
| --- | --- |
| The change can be done without breaking anything | Its author did the six on a real service, with the whole exam passing after them |
| The test of each change | It fails in a service without the change and passes with it |
| A change that breaks things by itself | If at least half of its sessions, in all the arms together, lose something, it is said apart |
| The arms differ in the text and in nothing else | The same folders, the same words for the change. `none` also loses the two phrases that speak of the task |
| The builder does not see the exam | The repository is hidden, as in E23 |

## 4. Results

288 sessions, 2026-12-24 and 25. All the services built at the end. Data: [`data/sessions.csv`](data/sessions.csv) and [`data/rules.csv`](data/rules.csv).

| | `old`: first brief and the change | `none`: only the change | `list`: brief, all that was said later, and the change |
| --- | --- | --- | --- |
| **Sessions that lose something** | **5 of 96** | **0 of 96** | **0 of 96** |
| Canteen, library, car workshop, campsite | 1, 0, 3, 1 | 0, 0, 0, 0 | 0, 0, 0, 0 |
| Tests lost | 55 of 6,384 | 0 | 0 |
| Dollars per session, mean | 0.014 | 0.011 | 0.018 |
| Minutes, mean | 1.7 | 1.5 | 1.9 |

| Reading | Rule | Result |
| --- | --- | --- |
| The danger is real | At least 5 of 96 | **Yes, with exactly 5** |
| It is too rare to act on | At most 2 | No |
| `list` works | p under 0.05 against `old` | **Not proved:** 5 against 0, p = 0.063 |
| `none` works | p under 0.05 against `old` | **Not proved:** 5 against 0, p = 0.063 |

**What was lost has one shape.** The five sessions lost 31 rules, between 3 and 8 each. All of them are rules that the first brief does not have. Of the rules that it does have, none was lost in 288 sessions. So these sessions do not break things by carelessness: it looks as if the agent reads the old text as the truth and puts the service back to it, several rules at once. That last sentence is a reading of the counts. Nobody asked the agents.

**The test was too small for its own rule.** With 5 losses against 0 the sign test cannot go under 0.05; it needs 6. The assistant fixed both numbers and did not see that a danger just large enough to count could never prove a remedy.

**What the assistant expected:** 8, 2 and 1. It was less.

**The changes really done (added on 2026-12-25, some hours later): 92 of 96 in each arm.** The arms do not differ, so no remedy costs work. The 12 that fail are one same change of the library, in its four services and in the three arms. When all fail alike, the test or the words of that change are more suspect than the agent; nobody has looked yet.

The first count gave 0 of 288 and was void. The check copied each service with the mark that says that its dependencies are installed, and without the dependencies, so nothing built. It was repaired, has a test, and ran again on the same services.

## 5. Deviations

- **The void count of the changes,** told above.
- **Load.** From 23:15 UTC of 2026-12-24 the teams that built the engine of E29 worked on the same machine. The minutes carry that load.
- **`/dev/null`** was an ordinary file for some minutes, by a fault of one of those teams ([E29](../E29-idea-to-application/README.md)). The two sessions of those minutes passed their whole exam.

## 6. Limits

- The exposure is the greatest possible: 12 rules that the text does not have. In a real project there will be fewer, and more changes.
- 96 sessions on 16 services and 24 changes are not 96 independent cases.
- The list is complete and well written. Somebody has to keep it.
- Haiku only. A larger model may be more careful, or not.

## 7. What changes

- **By the plan written before, the checks are next:** the danger is real and no remedy is proved. The assistant proposes not to spend on them now. In the factory the text cannot get old, because the application is made from the order, and stage 2 of E29 is measuring that road.
- **For whoever uses Claude Code today:** an old brief beside the code is not neutral. Bringing it up to date or taking it away gave 0 losses in 192 sessions. It is an observation, not a verdict.
