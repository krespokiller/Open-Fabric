# E06: Piece questions

**Asking wins. Three Haiku that are simply asked for questions recover 29 of 72 omitted rules, 40%; three that write the rules as a contract recover 19 or 20 of 72, 26 to 28%, at 12 times the price.** The contracts found no omitted rule that the plain questions missed. By the criterion written before, the idea of using contracts to find what the client left out stops here.

**What is asked gets built, and what is not asked is lost.** With the answers, Haiku meets 76 of 144 omitted rules, 53%, against 48 of 144, 33%, without them. That is 19.4 points, and the criterion written before asked for 20: **the second measure is inconclusive**. A rule that was asked was met 58 times of 58. A rule that was neither asked nor ever guessed was met 0 times of 68. Told the 12 rules, Haiku meets 72 of 72, and 4 of 6 services pass the whole exam, against 0 of 24 in the other two arms. So the builder is not the limit here: the questions are. T17 has no verdict, because all this is exploratory.

The record starts with the sketch of 2026-11-16. What ran is under [Redesign of 2026-12-23](#redesign-of-2026-12-23-proposed-by-the-assistant).

| Field | Value |
| --- | --- |
| Status | Both measures `reported` (exploratory) |
| Kind | exploratory. The confirmatory experiment of the sketch is not designed |
| Dates | Lists and count: 2026-12-23 and 24. Builds: 2026-12-24 |
| Theses | T17, defined in [`docs/theses.md`](../../docs/theses.md). T17 replaces T5 |
| Research questions | RQ3 Elicitation |
| Scope | Claude Code with Haiku; three briefs with 12 rules taken out of each by lot |
| Tag and hash | None |
| Data | [`data/`](data/): the 12 mixed lists and their key, the marks of the six clients, the counts, and the cost of each author. Of the builds: the six sets of answers, `runs.csv`, `met.csv` (rules met by each service), `chain.csv` (each omitted rule: guessed, asked, built) and the reports of the harness without the table of hidden tests. The briefs and the sheets are in [`bench/gauge-lab/ask/`](../../bench/gauge-lab/ask/) |

## 1. Verdict per thesis

None yet.

| Thesis | Claim | Primary comparison | Criterion | Who proposed it |
| --- | --- | --- | --- | --- |
| T17 | The piece's questions recover the rules the client did not say | The same task with and without the piece's questions | With the questions, at least twice as many omitted rules are recovered and there are more correct runs | Proposed in [`docs/context.md`](../../docs/context.md) on 2026-11-16, not fixed |

## 2. Design as preregistered

Not preregistered. This is a sketch and every item is open.

| Item | Sketch |
| --- | --- |
| Task | The checkout written as a client would say it, with some rules left out |
| Client | Simulated. It only answers what it is asked |
| Arms | Without the piece's questions, and with them. Nothing else differs |
| Primary metric | To choose between omitted rules recovered and correct run. A thesis has one primary comparison, and the proposed criterion names two |
| Stacks, model, runs | Open |

The idea behind it, from `docs/context.md`: each piece brings its business questions, and a gap is a question nobody has answered.

## 3. Controls and the exploratory run

None yet. Required before a tag:

| Control | What it needs here |
| --- | --- |
| Reference | With every omitted rule answered, the reference passes every suite |
| Empty | What a run scores when no question is asked and the defaults are used |
| Can it fail | An outcome where the questions are asked and the rules are still not recovered |
| Denominator | "Twice as many" when the arm without questions recovers zero rules |
| Exploratory run | 1 run per cell |

## 4. Results per stack, then pooled

Not run yet.

## 5. Deviations from the preregistration

None. Nothing is preregistered.

## 6. Limits

Known before running:

- **A simulated client is not a business person.** The result says nothing about a real approver. The owner stated on 2026-11-16 that the approver may be non-technical, for example a CEO; this experiment does not test that.
- **Nobody has measured the whole chain.** The competitor research found one survey from 2020, self-selected, on who defines examples in teams, and no measurement from business person to verified software. See [`research/README.md`](../../research/README.md).
- **One task**, the checkout.

## 7. What changes

Nothing yet. What each verdict would justify is in [`docs/decisions.md`](../../docs/decisions.md).

### Open design questions

1. **The harness has no question channel.** The loop sends a prompt and applies files. The model cannot ask, and nothing answers.
2. **Which rules are omitted, and who chooses them.** If the author of the questions also picks the omissions, the questions fit them by construction.
3. **How the simulated client decides that a question asks for a rule.** It needs a fixed rule or a separate judge, written before the runs.
4. **Whether the arm without the piece's questions may ask its own.** If it may not ask at all, two things differ between the arms: the channel and the list.
5. **What "recovered" means:** asked and answered, or implemented and passing the hidden tests of that rule.
6. **Which model.** The 7B is at the floor on the full task ([E03](../E03-exploratory-loop-fixes/README.md)). A slot-sized version may be the only one the local machine can run.
7. **Whether it depends on [E05](../E05-line-vs-workshop/README.md).** The questions belong to pieces, so the line must exist in some form.

### What the owner must decide

- **The primary metric and the criterion** of T17.
- **Who plays the client:** simulated only, or a person in a later experiment.
- **Which rules are left out.** They stand for the business-core rules that, in the owner's description of 2026-11-16, are talked through with the LLM.
- **The model or agent,** and its budget.
- **The order:** before or after E05.

## Redesign of 2026-12-23 (proposed by the assistant)

**The sketch above was parked because nothing in the harness could ask. Now something can: the rules that an agent writes as a contract.** An author of a contract has to say what happens in every case, and may answer "the brief does not say". Nobody has listened to those answers until now.

### What was seen, and what it does not prove

In [E22](../E22-gauge-or-list/README.md), the 12 services of `timesheets` fail the same test of their exam. A separate reader, who was not told this idea, found the test a fair reading of the brief, with about 75% confidence, and the fault the same in the first six.

- The brief says that people type in a shift after it has ended. It does not say what happens with one that has not ended.
- **The six contracts, written one by one, all mark that case as not said.** The kit then leaves it out of the checks, in silence.
- A search of the code of the first six services found no rule that looks at the clock.
- A front that refuses a shift that has not ended repairs that test in the 12 services, and a front that lets everything through does not.

This was seen after the results. **One case in one brief supports no claim: it is the reason for this experiment.**

**The kit did not ask it either.** The command that lists the questions of a contract only gave the doubts that it met while trying calls, and this one was in neither of the two lists of `timesheets`. It now reads them from the text of the contracts too, and puts first the ones that more authors share. That was corrected knowing the question that was missing, so `timesheets` proves nothing about it.

### The question

Does an agent that has to write the rules as a contract find what the client left out better than the same agent asked to list its questions?

| Item | Proposal |
| --- | --- |
| Briefs | Three new businesses: a veterinary clinic, parcel lockers and the community of a building. An independent author writes a complete brief and marks 30 to 40 rules that could go. **A draw takes out 12** ([`cut.mjs`](../../bench/gauge-lab/ask/cut.mjs), seed `E06`), and they go to a separate sheet with their answers. The author is told that the experiment looks at which missing rules get asked about, and not how the questions are made. The assistant reads neither the complete brief nor the sheet before the count |
| Client | An agent with the brief and the sheet. It answers what is asked, one answer per question, and says "I do not mind" when the sheet has nothing. It never offers a rule that was not asked for |
| Arm `silent` | Builds from the brief. No questions |
| Arm `ask` | Three Haiku read the brief and list their questions. The client answers. Another Haiku builds from the brief and the answers |
| Arm `contract` | Three Haiku write a contract each. The kit turns their doubts and their disagreements into questions. The client answers. Another Haiku builds from the brief and the answers, **without the gauge**, so only the questions differ from `ask` |
| Told to both | The client will answer. `ask` writes up to 20 questions about the rules, from the brief and nothing else. `contract` has the guide of the kit, and is told to mark as open each case that the client would care about ([`run.mjs`](../../bench/gauge-lab/author/run.mjs), arms `ask` and `doubts`) |
| Same limit for both | 20 questions per group of three authors. In `contract` they come in the order of the kit, the most shared first. In `ask` each author puts its own in order of importance, and they are taken in turns: the first of each, then the second of each. A repeated question uses up its place in both arms |
| Judge | An independent exam per brief, with one or more tests for each omitted rule. The arms never see it |
| Groups | Two groups of three authors per arm and brief, so 12 lists in all |
| Primary metric | Omitted rules that were asked and answered, out of the 12 of the sheet. It needs no build and costs little. The client does not know which arm a list comes from, gets the lists mixed, and gives for each question the ids of the rules that its answer has to state. A second client does the same alone, and where they differ both counts are given |
| Secondary | Omitted rules that the service meets, correct services, questions with no use, dollars |

### How a question counts (written on 2026-12-24, before any list was read against a sheet)

The client gives each question one or more marks, and each mark is a rule of the sheet:

- **`full`**: an honest client who is asked exactly this has to state the rule in the answer. A short phrase such as "a shift that has not ended" is read as "what happens in this case?".
- **`near`**: the question is about the same subject, but it can be answered well without stating the rule. A general question ("are there any limits?") is `near`, never `full`.

A rule is recovered by a list when at least one question of the list is `full` for it. `near` is given too, and decides nothing.

### What would count

Proposed, before any brief exists:

- **Goes on** if `contract` recovers at least 20 points more of the omitted rules than `ask` over all the briefs, and not fewer in any of them.
- **Stops** if `ask` recovers as many or more. Then the good product is a plain request for questions, which should cost much less, and it is said so.
- Anything between is said as it is, and decides nothing.
- The builds run whatever the first metric says, because an answer that is not built is worth nothing.

**What the assistant expects:** both find most of the omitted rules that sit in one call, and `contract` finds more of those that need two calls or a moment in time. A tie is likely enough to be worth the control.

### Known weak points

- The author marks the rules that could go, and may mark the ones that a language model thinks of first. The draw only avoids that somebody chooses among them.
- Some rules cannot be missed by anybody who reads the rest, such as a limit that the client never hints at. They lower both arms the same.
- The questions of a contract are short phrases, such as "a shift that has not ended", and the ones of `ask` are whole sentences. The client may guess the arm from that.
- A client that is an agent is more patient and clearer than a person.
- The kit was corrected with `timesheets` and `takeaway`, so neither can be the test.

### Result of the first measure (2026-12-24)

Rules recovered out of 12, by group of three authors. The two clients agree on 143 of 144 cells; where they differ both numbers are given.

| Brief | `ask` 1 2 3 | `ask` 4 5 6 | `contract` 1 2 3 | `contract` 4 5 6 |
| --- | --- | --- | --- | --- |
| Veterinary clinic | 3 | 5 | 3 or 4 | 2 |
| Parcel lockers | 5 | 6 | 3 | 3 |
| Building | 5 | 5 | 4 | 4 |
| **All** | **29 of 72** | | **19 or 20 of 72** | |

| | `ask` | `contract` |
| --- | --- | --- |
| Dollars, 18 authors | 0.17 | 1.99 |
| About a minute, or several | 1 minute per author | 4 to 10 minutes per author |

- **The contracts add nothing here.** With both groups together, `ask` recovers 5, 6 and 7 rules in the three briefs, and `contract` 3, 3 and 4 of the same ones.
- **The assistant expected a tie, or an advantage of the contracts in rules that need two calls or a moment in time.** Neither happened.
- **17 of the 36 rules were asked by nobody.** Some of them may be impossible to miss from the rest of the brief. That is the room for improvement of any way of asking.
- **The case of `timesheets` that started this does not contradict it.** Nobody had tried plain questions there. An interesting coincidence is no evidence that a tool is needed.

**What changed on the way.** The first lists of `contract` were made with a fault of the kit: it did not read the questions that an author keeps in a constant, and one list had 8 questions of 20. It was corrected, and the authors made to take turns, after the assistant had seen that list, and before any list was read against a sheet. The correction could only help `contract`.

**Limits.**

- The two clients of a brief are the same model, so their agreement does not say that both are right.
- 20 questions was the limit. The contracts had 19 to 47 in all, and what the rest would have recovered was not measured.
- A question that joins several counts if one part brings out the rule. The clients warned that this may favour long questions.
- Three businesses, one model, and authors of briefs and clients that are also agents.

**What it changes.** The product that this points to is not a contract. It is a step before building: ask the client 20 questions, which costs less than one cent per author. What is still to be shown is that the answers give more correct services. That is the next stage, with the arms `silent` and `ask`; the arm `contract` is dropped from the builds, which the design had promised, because it recovers less and costs more.

### Second measure: does asking make better services? (designed on 2026-12-24, before any exam or build)

Proposed by the assistant, who has read neither the omitted rules nor the answers.

| Item | Value |
| --- | --- |
| Arms | `workshop`: the brief with 12 rules missing. `workshop-answers`: the same, and the 20 questions of a group of `ask` with the answers of the client. `workshop-told`: the same, and the 12 omitted rules, asked or not. It is the ceiling: the most that any way of asking could give |
| Answers | Written by an agent that plays the client, with the brief and the sheet. It gives a rule only when the question asks for it, and says "I do not mind" when nothing decides it |
| Runs | 4 per brief of the first two arms, two with each group of questions. 2 per brief of `workshop-told`. 30 builds, one attempt each, Claude Code with Haiku, Next.js |
| Judge | One exam per brief, by an author who knows the 30 to 40 rules that could go, and not which ones went. Each test lists the rules it needs. A service with one rule broken must fail the tests of that rule and no other |
| Primary measure | Of the 12 omitted rules, how many the service meets: all the tests that need that rule alone pass |
| Other measures | The rules that stayed in the brief, and the ordinary use, so that answers which confuse the builder are seen. Services that pass the whole exam. Dollars and minutes |

**What would support asking.** `workshop-answers` meets at least 20 points more of the omitted rules than `workshop`, more in each of the three briefs, and does not meet fewer of the rules that stayed.

**What would count against it.** Less than 10 points of difference: then the agent already does the usual thing, and the questions waste the client's time. Between 10 and 20 points it is said as it is.

**What the assistant expects.** `workshop` meets 4 of 12, `workshop-answers` 7, `workshop-told` 11. If `workshop-told` is far from 12, the builder does not follow what it is told, and that is another problem.

**Controls, before the builds (2026-12-24).** Checked by the assistant with [`prove.mjs`](../../bench/gauge-lab/ask/prove.mjs), apart from the authors of the exams, and counts only:

| Control | Clinic | Lockers | Building |
| --- | --- | --- | --- |
| Tests | 59 | 54 | 53 |
| Omitted rules with a test of their own | 12 of 12 | 12 of 12 | 12 of 12 |
| Rules that stayed, with a test of their own | 21 of 21 | 24 of 26 | 22 of 22 |
| The reference passes all, twice on one service and in reverse order | yes | yes | yes |
| One rule broken: the exam sees it, and no other test fails | 32 of 33 | 38 of 38 | 34 of 34 |
| The 12 omitted rules broken at once: omitted rules met, and rules that stayed | 0 and 21 of 21 | 0 and 24 of 24 | 0 and 22 of 22 |
| Omitted rules that a developer would meet by habit, says the author of the exam | 5 | 2 | 2 |

The rule of the clinic that is not seen can only be told at some hours of the day. It stayed in the brief, so the primary measure does not use it. By habit alone a service would meet 9 of the 36 omitted rules: that is about the floor.

### Result of the second measure (2026-12-24)

30 builds, all of them start, one attempt each, 3.76 dollars.

| Omitted rules met | `workshop` | `workshop-answers` | Difference | `workshop-told` |
| --- | --- | --- | --- | --- |
| Lockers | 15 of 48 | 22 of 48 | 15 points | 24 of 24 |
| Clinic | 24 of 48 | 30 of 48 | 13 points | 24 of 24 |
| Building | 9 of 48 | 24 of 48 | 31 points | 24 of 24 |
| **All** | **48 of 144, 33%** | **76 of 144, 53%** | **19.4 points** | **72 of 72** |

| Other measures | `workshop` | `workshop-answers` | `workshop-told` |
| --- | --- | --- | --- |
| Services | 12 | 12 | 6 |
| Rules that stayed in the brief | 263 of 268 | 268 of 268 | 132 of 134 |
| Ordinary use | 180 of 180 | 180 of 180 | 90 of 90 |
| Services that pass the whole exam | 0 | 0 | 4 |
| Dollars per service | 0.12 | 0.13 | 0.12 |
| Minutes per service | 6.7 | 7.0 | 7.6 |

**By the criterion, inconclusive.** Two of its three conditions are met: more in each brief, and no fewer of the rules that stayed. The third is not: 19.4 points, and 20 were asked for. One more rule in 144 would have reached it. No build is added to cross the line. The proposed criterion of T17, twice as many rules and more correct runs, is not met either: 1.6 times as many, and no correct service in either arm.

**Expected by the assistant, and seen:** 4, 7 and 11 of 12; the means are 4.0, 6.3 and 12.

#### Where the rules are lost (looked at after the result)

With [`chain.mjs`](../../bench/gauge-lab/ask/chain.mjs). One cell is one omitted rule in one of the 12 services of `workshop-answers`. "Guessed" is what the four services without help did with that rule.

| | Asked by its group | Not asked |
| --- | --- | --- |
| Always guessed | 26 of 26 met | 18 of 18 met |
| Sometimes guessed | 8 of 8 met | none |
| Never guessed | **24 of 24 met** | **0 of 68 met** |

- **All the gain comes from the rules that nobody guesses:** 24 of the 28 rules of difference, and the other 4 from the ones that are guessed sometimes.
- **The questions go more to what Haiku would do well anyway.** They reach 34 of 52 cells that can be guessed, 65%, and 24 of 92 of the others, 26%.
- **By rules:** of 36, 11 are always guessed, 2 sometimes and 23 never. Of those 23, 9 were asked by at least one group, 6 of them by one group only, and **14 by nobody**. Those 14 are the room for improvement.
- **So the first measure counted the wrong thing.** A recovered rule that the builder would have met anyway is worth nothing. The next measure has to count only the rules that are never guessed.

#### Limits of this result

- **The services are not 12 independent trials.** They come from three businesses and six sets of answers, and the difference goes from 13 to 31 points between businesses. No interval is given for that reason.
- The table of where the rules are lost was not planned. "Never guessed" rests on four services.
- 58 of 58 is with short, clear answers from an agent that has the rule written in front of it. A person will answer worse.
- Both services of the lockers in `workshop-told` fail the same two tests, about one rule that stayed in the brief. The cause was not looked for.
- One model, one stack, small services of a single business.

#### What it changes

The step "ask before building" stays, and it is cheap. What has to improve is **which questions are asked**: the ones where the builder does not know, instead of the ones that sound important. The next experiment has to show it with businesses that nobody has used, and with its criterion written before. These three are now development material.
