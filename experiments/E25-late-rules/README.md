# E25: Rules that arrive late

**Designed, not run.** Asking before the build finds more rules each time, and never all of them ([E23](../E23-what-to-ask/README.md), [E24](../E24-what-nobody-asks/README.md)). This experiment asks what happens to the rest: the service is built, the client uses it and says what is missing. Does the change cost much, and does it break what worked?

| Field | Value |
| --- | --- |
| Status | `designed`. Proposed by the assistant on 2026-12-24, before any run |
| Kind | exploratory |
| Theses | None of the registry. It serves the decision of what to build: a list of questions before the build, or a loop of changes after it |
| Research questions | RQ3 Elicitation |
| Scope | Claude Code with Haiku, Next.js, the four businesses of E23 |

## 1. Verdict per thesis

None: exploratory.

## 2. Design

| Item | Value |
| --- | --- |
| Start | The services that E23 already built, from their files and with an empty database |
| Arm `workshop-late`, runs 1 to 4 | From the four of `workshop-chosen`: 20 questions were answered before the build. The builder also gets those answers |
| Arm `workshop-late`, runs 5 to 8 | From the four of `workshop`: nobody asked anything |
| What the client says | Every rule that the service breaks, whether it was in the brief or not, and the omitted one that no test can tell. The words are those of `workshop-told` |
| Reference `workshop-told` | Everything told before the build. Four per business: the one of E23 and three new ones |
| Session | One, new, with no memory of the first. One attempt |
| Builds | 32 changes and 12 new references: 44 |
| Primary measure | Services that pass their whole exam, of 16 in each group |
| Other measures | Omitted rules met, before and after. **Tests that passed before the change and fail after it.** Dollars from the start, first build included |

Rules asked for in each run, counted before the builds:

| | Runs 1 to 4, after 20 answers | Runs 5 to 8, nobody asked |
| --- | --- | --- |
| Canteen | 3, 3, 4, 4 | 9, 8, 9, 8 |
| Library | 5, 5, 4, 4 | 11, 11, 9, 11 |
| Car workshop | 4, 4, 4, 4 | 12, 9, 9, 9 |
| Campsite | 7, 7, 9, 9 | 10, 10, 10, 11 |

**What would say that late is fine,** for each of the two groups apart: at least 95% of the omitted rules met, at most 1% of the tests that passed are lost, and at most 3 whole exams fewer than `workshop-told`.

**What would say that late is dear:** more than 5% of the tests lost, or 7 whole exams fewer or worse. Between the two it is said as it is.

**What the assistant expects.** Whole exams: `workshop-told` 11 of 16, after 20 answers 10, from nothing 8. Tests lost: 0.5% and 1%. Dollars in all: 0.15, 0.24 and 0.21.

**If late is fine for both,** asking before the build is worth what it saves in changes and no more, and the effort goes to how the client finds out what is missing. If it is fine only after the 20 answers, the questions pay for themselves.

## 3. Controls

| Control | How |
| --- | --- |
| The exam | The one of E23, proved there. The reference `workshop-told` says how many whole exams can be expected |
| The start is the same service | It is copied from the folder of its run, without the stamp of the installation. Its earlier result is the one that E23 published |
| The builder does not see the exam | The repository is hidden, as in E23. The client says rules, never tests |

## 4. Results

None yet.

## 5. Deviations

None yet.

## 6. Limits

- **The client here sees every rule that is broken.** The exam chose them. A real client finds some of them, late, and one by one. This measures the change and not the discovery.
- One change with everything at once. Many small ones may break more.
- The database starts empty: nothing is said about moving the data of a service in use.
- One canteen rule cannot be tested. One rule of the canteen that stayed in the brief fails in two services by the sample data of the exam ([E23](../E23-what-to-ask/README.md)): those two can hardly pass their whole exam.

## 7. What changes

Nothing yet.
