# E26: Rules one by one

> **Correction of the same day, after looking for the causes.** The loss of the canteen is probably not a real one, and then the services are 2 of 8: "in between" by the rule. The other two are real and have one cause: the agent compared the service with the brief, found rules that the brief does not have, and took them out on purpose. See "Why it broke".

**Told one by one, to an agent that does not remember, the rules break things in 3 of 8 services.** The criterion said that 3 was enough, so by the rule there is a problem, at its edge: 11 of 529 tests lost, 2.1%, all in three services. What breaks does not come back by itself. Every rule that was in the brief is still met at the end, 194 of 194.

**It costs three times as much** as saying everything in one message: 12 cents per service against 4. The result is similar: 4 whole exams of 8 against 5.

When the client says everything at once the change is cheap and breaks almost nothing ([E25](../E25-late-rules/README.md)). A real client says it in pieces, on different days.

| Field | Value |
| --- | --- |
| Status | Stage 1 `reported` (2026-12-24). Designed by the assistant and published before any run |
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

### Stage 1 (2026-12-24)

78 sessions, 0.93 dollars, all ended by themselves.

| Service | Sessions | Tests failing: start, end | Lost at the end, of those that ever passed | Failing in E25, all at once |
| --- | --- | --- | --- | --- |
| Canteen 1 | 9 | 9, 0 | 0 of 57 | 0 |
| Canteen 2 | 8 | 9, 2 | **1 of 56** | 2 |
| Library 1 | 11 | 20, 0 | 0 of 78 | 0 |
| Library 2 | 11 | 18, 0 | 0 of 78 | 0 |
| Car workshop 1 | 10 | 23, 1 | 0 of 72 | 7 |
| Car workshop 2 | 9 | 20, 7 | **6 of 72** | 1 |
| Campsite 1 | 10 | 12, 0 | 0 of 58 | 0 |
| Campsite 2 | 10 | 12, 4 | **4 of 58** | 0 |
| **All** | **78** | | **11 of 529, 2.1%, in 3 services** | |

| | One by one | All at once (E25) |
| --- | --- | --- |
| Omitted rules met | 86 of 94 | 89 of 94 |
| Rules that were in the brief | 194 of 194 | 191 of 194 |
| Whole exams | 4 of 8 | 5 of 8 |
| Dollars of the changes, per service | 0.116 | 0.038 |
| Minutes of the changes, per service | 13.9 | 3.4 |

- **One by one breaks things:** 3 services, and 3 were needed. The other condition, 3% of the tests, is not met. One service less and it would have been in between.
- **A test that broke never passed again:** 11 breaks, 11 lost at the end. It is not chance of the exam.
- **Of the rules that a test can tell, 74 were met right after they were said and 69 at the end.**
- **The assistant expected** 3 services, 2%, 4 whole exams and 25 cents. It was right except in the dollars, which were half.

### Why it broke (2026-12-24)

Another agent read the changes, the logs and the exam, so that the assistant stays blind to it. The 11 lost tests come from 3 sessions, one per service.

| Service | Step | Tests | What happened | A list of what was said would avoid it | A check of the earlier rule would catch it |
| --- | --- | --- | --- | --- | --- |
| Car workshop 2 | 7 | 6 | The session did its change well. Then it compared the code with the brief and took out four rules said in earlier steps, because the brief does not have them. It says so in its last message | Probably | Yes, the 6 |
| Campsite 2 | 5 | 4 | The same, with two rules | Probably | Yes, the 4 |
| Canteen 2 | 5 | 1 | The new rule allows two readings, and the session took the strict one and said so. What would settle it had been left out of the brief, and nobody said it to this service | No | No |

- **The cause is a text that got old.** The rules that the client says later are in the code and not in the brief. An agent that trusts the brief sees them as mistakes.
- **"Keep everything else working as it does now" was in the message and did not prevent it.** One of the rules was even in the README of the project, and the session took it out of there too.
- **They are 2 decisions in 78 sessions,** and not 10 separate events. The tests lost say how large each one is, and not how often it happens.
- **It was caused in part by the instrument:** each session gets the first brief again. Who keeps an old specification in the project, or pastes it, is in that case. Who only asks for the change is not.

## 5. Deviations

- Stage 2 changes before being designed in detail. Chains give 2 events in 78 sessions, too few to compare remedies. [E27](../E27-old-text/README.md) takes its place.

## 6. Limits

- Eight services, two per business. A difference of one or two services with E25 may be chance.
- The client says only what is really broken, says it well, and in the end says everything on the list.
- The client never complains again about a rule that was lost. A real one might.
- A test that fails by chance in the last step counts as lost. In E25 none of 943 did in one of the groups.
- About ten changes. A service in use gets many more.
- The database starts empty at each step.

## 7. What changes

- **Stage 2 is now [E27](../E27-old-text/README.md):** the same danger, looked for where it is most exposed.
- For whoever uses an agent today: saying ten things in one message is cheaper than in ten, and here not worse.
