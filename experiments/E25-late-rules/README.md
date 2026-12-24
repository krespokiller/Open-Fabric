# E25: Rules that arrive late

**A rule that arrives after the build costs 3 to 4 cents and 3 to 4 minutes, and breaks almost nothing.** 32 services already built got everything that was missing, in one message. They ended about as good as the ones that were told everything from the start: 11 and 13 whole exams of 16, against 13. Of 1,768 tests that passed before the change, 2 failed after it. **The criterion of "late is fine" is met in both groups.**

**The limit is large: here the client sees every broken rule and says it well, all at once.** A real one finds them late, one by one, and not all. That is not measured.

Asking before the build only gets better the longer the list, and never finds everything ([E23](../E23-what-to-ask/README.md), [E24](../E24-what-nobody-asks/README.md)).

| Field | Value |
| --- | --- |
| Status | `reported` (2026-12-24). Designed by the assistant and published before any run |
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

44 builds, 2026-12-24. All ended by themselves and none was left out. 32 changes 1.15 dollars, 12 new references 1.77.

| | Nobody asked, changed later | 20 answers, changed later | Everything told before |
| --- | --- | --- | --- |
| Services | 16 | 16 | 16 |
| Omitted rules met, before the change | 39 of 188 | 114 of 188 | |
| **Omitted rules met, at the end** | **181 of 188, 96.3%** | **187 of 188, 99.5%** | 187 of 188, 99.5% |
| Rules that were in the brief | 385 of 388 | 386 of 388 | 386 of 388 |
| **Tests that passed and fail after the change** | **2 of 825, 0.24%** | **0 of 943** | |
| **Whole exams** | **11** | **13** | 13 |
| Canteen, library, car workshop, campsite | 2, 4, 1, 4 | 2, 4, 3, 4 | 3, 4, 2, 4 |
| Dollars of the change | 0.043 | 0.029 | |
| Dollars in all, without the questions | 0.145 | 0.179 | 0.148 |
| Minutes of the change | 3.6 | 2.7 | |

| Condition of "late is fine" | Nobody asked | 20 answers |
| --- | --- | --- |
| At least 95% of the omitted rules | 96.3%, yes | 99.5%, yes |
| At most 1% of the tests lost | 0.24%, yes | 0%, yes |
| At most 3 whole exams fewer | 2 fewer, yes | The same, yes |

- **Before the change, none of these 32 services passed its whole exam** (E23).
- **The first margin is thin.** 95% was 179 of 188 and it got 181. Of the 7 rules missing, 5 are of the car workshop and 3 of them of one service, which left 7 tests of its exam failing: it was asked for 12 rules, the most of all.
- **Whether asking first helps the end result is not settled.** 13 against 11 whole exams of 16 may be chance. In dollars it does not pay here: making and choosing the 20 questions costs about 4 cents more per list, and is not in the table.
- **The assistant expected less:** whole exams 11 for everything told, 10 after the answers and 8 from nothing; it was 13, 13 and 11. In dollars it expected 0.15, 0.24 and 0.21.

## 5. Deviations

- The first launch failed at its first command, by a missing line in the script of the assistant. Nothing was built.
- The results of the canteen and of the library were looked at while the other two businesses ran. Nothing was changed after looking.

## 6. Limits

- **The client here sees every rule that is broken.** The exam chose them. A real client finds some of them, late, and one by one. This measures the change and not the discovery.
- One change with everything at once. Many small ones may break more.
- The database starts empty: nothing is said about moving the data of a service in use.
- One canteen rule cannot be tested. One rule of the canteen that stayed in the brief fails in two services by the sample data of the exam ([E23](../E23-what-to-ask/README.md)): those two can hardly pass their whole exam.

- The first services and one of the four references per business are those of E23, built on another day.
- Haiku only, one stack, and small services written by the same agent that changes them.

## 7. What changes

- **By the rule written before the runs,** asking before the build is worth what it saves in changes and no more, and the effort goes to how the client finds out what is missing.
- **It moves the question of the project.** An agent can add a rule that somebody says. What is not known is whether somebody says it, and whether the service keeps it after many changes.
- **Next, proposed by the assistant:** the same rules one by one, each in a new session, with and without a check that stays for each rule already said. If changes one by one break more, that check is a candidate for the centre of OpenFabric.
