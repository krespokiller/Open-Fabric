# E27: The text that got old

**Designed, not run.** In [E26](../E26-one-by-one/README.md) an agent took out rules that the client had said, because the brief did not have them. It happened in 2 of 78 sessions. This experiment looks for it where it is most exposed, and tries the two simplest remedies: to keep the text up to date, and not to give the old one.

| Field | Value |
| --- | --- |
| Status | `designed`. Proposed by the assistant on 2026-12-24, before any run |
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

None yet.

## 5. Deviations

None yet.

## 6. Limits

- The exposure is the greatest possible: 12 rules that the text does not have. In a real project there will be fewer, and more changes.
- 96 sessions on 16 services and 24 changes are not 96 independent cases.
- The list is complete and well written. Somebody has to keep it.
- Haiku only. A larger model may be more careful, or not.

## 7. What changes

Nothing yet.
