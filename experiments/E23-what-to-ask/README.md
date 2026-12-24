# E23: What to ask

**Asking the client works, and choosing the questions works better. It meets the criterion written before the builds.** On four businesses that nobody had used, with 12 rules taken out of each brief, a Haiku that builds from the brief alone meets 39 of 188 of the missing rules (21%). With the answers to 20 plain questions it meets 86 (46%). With the answers to 20 questions that a second Haiku chose among 60, it meets **114 (61%)**. The questions and the choice cost about 4 cents per group of authors.

**No service of those 48 passes its whole exam.** With every rule told, 3 of 4 do. What is asked is always built, 166 of 166; what is not asked and never guessed never is, 0 of 172. **What is missing now is questions that nobody writes:** half of the rules that a builder never guesses are in no question of the pool.

This experiment looks for a way of asking the client that finds the rules a builder would not guess. In [E06](../E06-piece-questions/README.md) every rule that was asked got built, 58 of 58, and Haiku's questions reached only 24 of 92 of the ones it never guesses, 26%. The rest were lost, 68 of 68.

| Field | Value |
| --- | --- |
| Status | Stages 1, 1b and 2 `reported` (exploratory). The assistant proposed all of it on 2026-12-24, each stage before its first run |
| Kind | exploratory, in two stages: choose a way of asking, then try it on businesses that nobody has used |
| Dates | 2026-12-24 |
| Theses | T17, defined in [`docs/theses.md`](../../docs/theses.md) |
| Research questions | RQ3 Elicitation |
| Scope | Claude Code with Haiku, Next.js |
| Tag and hash | None |
| Data | [`data/`](data/): the mixed lists and their key, the marks of the six clients, `recall.csv`, the pools, the 54 choices, `chosen.csv` and the cost of each author. The lists of `ask` come from E06. Stage 2 is in [`data/stage2/`](data/stage2/): `runs.csv`, `met.csv`, the two `chain` files, `ceiling.csv`, the pools and choices, the answers of the clients and the reports of the harness without the table of hidden tests |

## 1. Verdict per thesis

None: exploratory.

## 2. Design

### Stage 1: choose, on the three briefs of E06

The clinic, the lockers and the building have already given their result, so here they are development material. **Nothing from this stage counts as evidence that asking works.**

| Item | Value |
| --- | --- |
| Arm `ask` | The one of E06: read the brief and write 20 questions. The same lists, made on 2026-12-23. It is the control |
| Arm `grid` | The author fills a table before asking: each call of the brief against ten fixed headings (who, how much, when, twice, two at once, state, what else changes, exceptions, figures, what is shown). For each one it writes what a builder would do without asking, and then chooses |
| Arm `code` | The author reads a service that was already built from the brief alone, and tells the client what the code decided on its own: "a customer can cancel one minute before and gets all the money back. Is that right?". The services are the four of the arm `workshop` of E06 |
| Authors | Six Haiku per arm and brief, in two groups of three. Up to 20 questions each, taken in turns |
| Client | Two agents per brief that mark the lists alone, mixed and without the name of the arm, with the rule of E06: `full` when an honest client who is asked exactly this has to state the rule. For "the service does X, is that right?", `full` when the rule says something else about that same case, so that the client has to correct it, or when it confirms it |
| Primary measure | **Rules never guessed** that are recovered in the first 20 questions of each group, out of 46: 23 rules by 2 groups. A rule is never guessed when none of the four services of `workshop` in E06 meets it. Both clients must agree |
| Other measures | The same with 40 questions and with all of them (at most 60), which says whether the limit is the choice or the author. The rules that are guessed. Dollars |

**The headings were written by the assistant from general knowledge of this kind of service.** The assistant has read neither the omitted rules nor the answers, only counts.

**What would choose a way.** `grid` or `code` goes on to stage 2 if it recovers at least 7 more of the 46 than `ask` (15 points) with 20 questions. If both do, the one with more; with the same number, the cheaper. If none does, but one has them within its 60 questions, the next step is how to choose among them. If not even with 60, asking has a low ceiling with this model, and it is said.

**What the assistant expects.** `ask` 12 of 46, as in E06; `grid` 16; `code` 20, because it is easier to see a decision that is already taken than one that is missing.

### Stage 2: try it, on new businesses

See [below](#stage-2-four-new-businesses-designed-on-2026-12-24-before-any-brief), after the results that led to it.

## 3. Controls and the exploratory run

| Control | How |
| --- | --- |
| The client marks the same whatever the arm | The lists of `ask` were already marked in E06. The new marks of their first 20 questions have to agree with those: if they differ in more than 5 of 72 cells, the marks are not used until it is known why |
| The two clients agree | Counted, and both numbers are given where they differ |
| The authors see only what they should | The sandbox hides the repository, and `code` gets the code of the service with no result and no test |

## 4. Results

### Stage 1 (2026-12-24)

Rules never guessed that are recovered, out of 46 (23 rules, two groups of authors each).

| | First 20 questions | First 40 | All, 60 at most |
| --- | --- | --- | --- |
| `ask` | 12 | 22 | 24 |
| `grid` | 11 | 18 | 23 |
| `code` | **16** | 25 | 26 |
| Needed with 20 | 19 | | |

| With 20 questions | Clinic, of 12 | Lockers, of 16 | Building, of 18 | Rules that are guessed, of 26 |
| --- | --- | --- | --- | --- |
| `ask` | 3 | 3 | 6 | 17 |
| `grid` | 1 | 5 | 5 | 15 |
| `code` | 3 | 5 | 8 | 13 |

- **By the criterion, neither goes on.** `code` has 4 more than `ask`, and 7 were needed.
- **The table of headings does nothing,** and in the clinic it does worse.
- **Reading the code points the right way:** more of the rules that matter and fewer of the ones that Haiku guesses anyway. With so few groups the difference may be chance.
- **More questions do more than another way of asking.** `ask` with 40 reaches 22, above any arm with 20.
- **Together, the three arms reach 13 of the 23 rules with 20 questions each, and 17 with all of theirs.** Six rules were reached by nobody.
- Dollars for 18 authors: `ask` 0.17, `grid` 0.30, `code` 0.35, and `code` needs a service built before, about 0.12 each.
- **The assistant expected** 12, 16 and 20. It was wrong about both new arms.

**Controls.** The marks of the first 20 questions of `ask` are the same as in E06 in 72 of 72 cells. The two clients agree on 216 of 216 cells, by group and rule. That looked too good, so it was checked: the files differ question by question (the clinic has 107 and 97 `full` marks), they were finished within seconds of each other, and no session opened the file of another. Two clients that are the same model read alike: **take them as one judge, not as two**.

### Stage 1b: choosing 20 among those already written (designed on 2026-12-24, before any choice)

The criterion of stage 1 said what to do in this case: study the choice.

| Item | Value |
| --- | --- |
| Pools | `pick-ask`: all the questions of a group of `ask`. `pick-code`: all those of a group of `code`. `pick-both`: both, in turns |
| Who chooses | One Haiku, with the brief and the pool. For each question it writes what the builder would do without asking and how likely it is that the client wants something else, and joins the repeated ones. Then it gives 20 numbers |
| No rewriting | It chooses by number, so the marks of stage 1 hold, nobody has to mark again, and a choice cannot be favoured by its wording |
| Runs | 3 choices per pool, group and brief: 54 |
| Measure | Rules never guessed among the 20 chosen, out of 46, as the mean of the three choices |
| Controls | The first 20 of the pool, and a blind choice of 20, which is worked out exactly |
| What would choose a way | 19 of 46 or more, as in stage 1. The best goes to stage 2 |
| What would stop it | No pool above its first 20 by 3 or more: then Haiku does not know which of its questions matter, and the way out is to ask more questions and not to choose |

**The assistant expects** `pick-ask` 17, `pick-code` 20 and `pick-both` 21.

### Result of stage 1b (2026-12-24)

54 choices, all with 20 different numbers, 0.82 dollars. Out of 46, as the mean of three choices per group.

| Pool | First 20 | A blind choice | **Chosen** | The whole pool |
| --- | --- | --- | --- | --- |
| `ask`, 53 to 60 questions | 12 | 14.4 | **21.7** | 24 |
| `code`, 41 to 60 | 16 | 17.2 | **22.3** | 26 |
| `both`, 97 to 116 | 14 | 15.4 | **21.7** | 31 |

- **The three pass the criterion of 19.** With `ask` it is 5 of 12 in the clinic, 6 of 16 in the lockers and 10.7 of 18 in the building, against 3, 3 and 6 of the first 20.
- **The order in which the authors put their questions is worse than chance** for the rules that matter: they were told to put the most important first, and those are the ones that a builder already does well.
- **It is steady.** In the pool `ask`, the three choices of a group differ by one rule at most.
- **More questions to choose from did not help.** `both` has 7 more rules in the pool, and the chooser finds no more of them.
- **What this cannot find:** what nobody wrote. In the pool `ask` that is 22 of 46.
- **The assistant expected** 17, 20 and 21.
- Checked because the jump is large: no session opened a file outside its own folder.

**Which one goes on.** By the letter of the criterion it is `code`, by 0.7 of a rule. **The assistant proposes `ask`** and says so as a departure: that difference is noise, `code` needs a service built and thrown away, and "is that right?" invites a person to say yes. `both` costs more and gives no more.

### Stage 2: four new businesses (designed on 2026-12-24, before any brief)

| Item | Value |
| --- | --- |
| Briefs | A public library, a car workshop, a school canteen and a campsite. Independent authors, with the same assignment as in E06, who are not told how the questions are made. A draw takes out 12 rules of each (`cut.mjs`, seed `E23`) |
| Arms | `workshop`: the brief alone. `workshop-answers`: with the answers to the first 20 questions of three authors, as in E06. `workshop-chosen`: with the answers to the 20 that another Haiku chooses among all those of the same three authors. `workshop-told`: with the 12 rules, as a control of the exam and of the builder |
| Runs | 4 per business of the first three arms, two with each group of authors. 1 per business of `workshop-told`. 52 builds, one attempt, Claude Code with Haiku, Next.js |
| Choice | One per group, the first one that comes out. None is repeated |
| Client | One agent per business answers the four lists, mixed and without the name of the arm. It gives a rule only when a question asks for it |
| Exam | One per business, as in E06, by an author who does not know which rules went. Proved with `prove.mjs` before any build |
| Primary measure | Omitted rules that the service meets, of 192 per arm |
| Other measures | The rules that stayed, the ordinary use, whole exams, dollars, and `chain.mjs`: guessed, asked, built |

**What would support asking with a choice.** `workshop-chosen` meets at least 20 points more of the omitted rules than `workshop`, more in each of the four businesses, and no fewer of the rules that stayed.

**What would count against it.** Less than 10 points. Between 10 and 20 it is said as it is.

**What would support the choice itself.** `workshop-chosen` meets at least 5 points more than `workshop-answers`, and is not behind in more than one business.

**What the assistant expects.** `workshop` 35%, `workshop-answers` 53%, `workshop-chosen` 63%, `workshop-told` 100%.

**Why few services will pass the whole exam in any arm but the last:** about half of the rules that a builder never guesses were not in the questions of any author of `ask`.

**The briefs (2026-12-24, before any list).** 36 or 37 rules that could go in each, 13 endpoints, 1353 to 1445 words, a little longer than those of E06. The author of the library warns that some names of fields hint that a rule exists. That is the same for every arm.

**Controls of the exams, before the builds (2026-12-24).** Made by the assistant with `prove.mjs`, apart from the authors, and counts only. All four references pass their exam, twice on one service and in reverse order.

| Control | Canteen | Library | Car workshop | Campsite |
| --- | --- | --- | --- | --- |
| Tests | 57 | 78 | 73 | 58 |
| Omitted rules with a test of their own | 11 of 12 | 12 of 12 | 12 of 12 | 12 of 12 |
| Rules that stayed, with a test of their own | 25 of 25 | 25 of 25 | 24 of 24 | 23 of 24 |
| One rule broken: the exam sees it, and no other test fails | 36 of 37 | 37 of 37 | 36 of 36 | 35 of 36 |
| The omitted rules broken at once: omitted rules met | 0 | 0 | 0 | 0 |
| Omitted rules that a developer would meet by habit, says the author of the exam | 3 | 1 | 2 | 2 |

One omitted rule of the canteen cannot be told from outside without moving the clock. It leaves the count, so there are 47 omitted rules and **188 cells per arm, not 192**.

**The lists.** 24 authors, 0.25 dollars, and 8 choices, 0.10. Between 5 and 9 of the 20 chosen questions were also among the first 20. The client of each business wrote down which rule each answer gives. The assistant has not looked at how many each arm got.

### Result of stage 2 (2026-12-24)

52 builds, 6.96 dollars. Omitted rules that the service meets:

| Arm | Canteen | Library | Car workshop | Campsite | All | Dollars, minutes per service |
| --- | --- | --- | --- | --- | --- | --- |
| `workshop` | 14 of 44 | 6 of 48 | 12 of 48 | 7 of 48 | **39 of 188, 21%** | 0.10, 6.4 |
| `workshop-answers` | 28 of 44 | 24 of 48 | 18 of 48 | 16 of 48 | **86 of 188, 46%** | 0.15, 7.2 |
| `workshop-chosen` | 36 of 44 | 30 of 48 | 32 of 48 | 16 of 48 | **114 of 188, 61%** | 0.15, 7.1 |
| `workshop-told`, one per business | 11 of 11 | 12 of 12 | 12 of 12 | 12 of 12 | 47 of 47 | 0.15, 7.3 |

| Arm | Rules that stayed in the brief | Ordinary use | Whole exam |
| --- | --- | --- | --- |
| `workshop` | 385 of 388 | 235 of 236 | 0 of 16 |
| `workshop-answers` | 388 of 388 | 236 of 236 | 0 of 16 |
| `workshop-chosen` | 386 of 388 | 235 of 236 | 0 of 16 |
| `workshop-told` | 96 of 97 | 59 of 59 | 3 of 4 |

**The criterion, as it was written.**

| Condition | Result | Met |
| --- | --- | --- |
| `workshop-chosen` at least 20 points above `workshop` | 39.9 points | Yes |
| More in each of the four businesses | 50, 50, 42 and 19 points | Yes |
| No fewer of the rules that stayed | 386 against 385 | Yes, by one rule |
| The choice: at least 5 points above `workshop-answers` | 14.9 points | Yes |
| Not behind in more than one business | 18, 13, 29 and 0 points: a draw in the campsite | Yes |

- **How sure.** The services of one business share brief and answers, so the unit is the business and there are four. Worked out after the fact, the mean difference by business is 40.1 points with a 95% interval of 23.5 either way. For the choice against the first 20 it is 15.0, and 19.3 either way: **that part can still be chance.**
- **T17 is not met by its own proposed criterion.** It asks for twice as many omitted rules, and there are 2.9 times as many, and for more correct services, and there are none.
- **The assistant expected** 35, 53, 63 and 100%. The builder alone guesses less than expected, 21%.

**Where the rules are lost** (`chain.mjs`; one cell per service and omitted rule).

| | `workshop-answers` | `workshop-chosen` |
| --- | --- | --- |
| Asked: met | 66 of 66 | 100 of 100 |
| Not asked, and never met by `workshop`: met | 0 of 98 | 0 of 74 |
| Not asked, and met at times or always by `workshop`: met | 20 of 24 | 14 of 14 |

**Nobody writes the question, or it is written and not chosen** (`ceiling.mjs`, designed after seeing the result). One agent per business marked the whole pools. 35 of the 47 rules are never met by `workshop`; with two groups of authors that gives 70 chances.

| | Of 70 |
| --- | --- |
| In the first 20 questions | 18 to 21 |
| In the 20 chosen | 30 to 33 |
| In the whole pool of the group, 50 to 60 questions | 36 |

The lower number is that of the marker and the higher that of the client.

- **The choice leaves little behind:** the pool has 3 to 6 rules more than what was chosen.
- **The authors are the limit.** 34 of the 70 are in no question. In the campsite it is 15 of 20, and that is why choosing gains nothing there.
- **More authors of the same kind add little.** One group reaches 18 of the 35 rules on average, and both together 21. **14 rules were written by none of the six authors.**

**The rule of the brief that `workshop-chosen` loses.** It is the same one in the two canteen services that had the same answers. An agent that read code, sessions and results, and ran nothing, says that the rule is well built in both. They were asked about a combination of data, the client said it did not mind, and both chose to refuse it. The sample data of the exam have that combination. **The count is not changed.** The ordinary use that one of them fails is its own mistake: it stretched an answer that left a detail open. So "I do not mind" also changes what gets built.

**Checks.** No session named the folders of the exams, the answers or the results in a command or a path, in 52 of 52. The marker and the client agree on 178 of 192 cells, by list and rule. In the other 14 the client gave a rule that the marker would not have counted as asked, never the other way round: **the client was a little generous**, with both arms.

## 5. Deviations

- One author of `code` (lockers, 4) wrote its list inside the folder of the service, and the runner did not find it. The list was taken as it was from the record of its session, before any list was marked.
- The six authors of `code` read four services, so services 1 and 2 are read twice.

## 6. Limits

- The three briefs have been used, and the idea of `code` comes from their result.
- `code` needs a service built first, about 0.12 dollars and 7 minutes. Its price has to include it.
- "Never guessed" rests on four services per brief.
- A client that is an agent reads 20 lines with patience. A person may say yes to everything, above all to "is that right?". That is a danger of `code` that no agent will show.
- Stage 2 has four businesses, one client per business and one model. The client is an agent that knows its 12 rules and gives them when asked. A person forgets, gets tired or says yes.
- The 12 rules went by lot. The ones that a real client forgets may be easier or harder to ask for.
- `met` needs a test of its own per rule, so one canteen rule is out.

## 7. What changes

- **Proposed by the assistant:** any flow that starts from a brief asks before building: three authors, one that chooses 20, and the answers go to the builder. It costs about 9 cents more per service, nearly half of it for the questions.
- **Not ready to promise a correct service.** Zero of 48 pass the whole exam.
- **Next:** questions that these authors do not write. Neither more authors of the same kind nor a better choice reaches them.
