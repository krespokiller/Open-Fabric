# E26: Rules one by one

**Designed, not run.** When the client says everything that is missing in one message, the change is cheap and breaks almost nothing ([E25](../E25-late-rules/README.md)). A real client says it in pieces, on different days, to an agent that no longer remembers the earlier ones. This experiment asks whether the service then loses what it had.

| Field | Value |
| --- | --- |
| Status | `designed`. Proposed by the assistant on 2026-12-24, before any run |
| Kind | exploratory |
| Theses | None of the registry. It serves the decision of whether OpenFabric needs a check that stays for each rule already said |
| Research questions | RQ3 Elicitation |
| Scope | Claude Code with Haiku, Next.js, the four businesses of E23 |

## 1. Verdict per thesis

None: exploratory.

## 2. Design

**Stage 1: does the problem exist?** One arm only. If changes one by one break nothing, a check that prevents it has nothing to do, and the money of a second arm is saved.

| Item | Value |
| --- | --- |
| Start | The first two services of `workshop` of E23 in each business: 8 services that nobody asked anything |
| Step | A new session of `workshop-late` with the brief, the service as the step before left it, and **one** rule. It is told nothing about the rules of the earlier steps |
| Which rule | The first one, in an order drawn by hash, that has not been said and that the service breaks now. The list is closed at the start |
| End | When no rule of the list is left to say |
| A rule lost after it was said | It is not said again: it is what is counted |
| Exam | The whole one after each step. The builder never sees it |
| Sessions | At most 80 |
| Reference | The same 8 services in E25, with everything in one message: 5 whole exams of 8, 3.8 cents per service |

**Primary measure:** tests that passed at some moment and fail at the end, and in how many services.

**Others:** rules said that are met at once and at the end, times that a test broke even if it came back, whole exams, dollars and minutes.

| Reading | Rule |
| --- | --- |
| One by one breaks things | At least 3 of the 8 services end with something lost, or at least 3% of the tests that ever passed are lost |
| One by one is fine | At most 1 service, and at most 1% of the tests |
| In between | It is said as it is |

**What the assistant expects:** something lost in 3 of 8 services, 2% of the tests, 4 whole exams, 25 cents per service.

**If it breaks things, stage 2** compares, from the same services and with the same rules in the same order: nothing kept, a list of everything already said, and that list with a check per rule that runs after each change. **If it is fine,** no such check is justified at this size, and the next question is how the client finds what is missing.

## 3. Controls

| Control | How |
| --- | --- |
| The exam | The one of E23, proved there |
| The start | The same folders that E25 used for its runs 5 and 6. The failing tests of the start agree with the results of E25 |
| The count | `gauge-lab/ask/drip.mjs`, with tests of its own for the choice of the rule and for what counts as lost |
| The builder does not see the exam or the list | The repository is hidden, as in E23 |

## 4. Results

None yet.

## 5. Deviations

None yet.

## 6. Limits

- Eight services, two per business. A difference of one or two services with E25 may be chance.
- The client says only what is really broken, says it well, and in the end says everything on the list.
- The client never complains again about a rule that was lost. A real one might.
- A test that fails by chance in the last step counts as lost. In E25 none of 943 did in one of the groups.
- About ten changes. A service in use gets many more.
- The database starts empty at each step.

## 7. What changes

Nothing yet.
