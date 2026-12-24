# E24: The rules nobody asks about

**Designed, not run.** In [E23](../E23-what-to-ask/README.md) half of the rules that a builder never guesses were in no question. This experiment tries to bring them out by saying aloud what the service will do when nobody says otherwise, so that the client can correct it.

| Field | Value |
| --- | --- |
| Status | Stage 1 `designed`. Proposed by the assistant on 2026-12-24, before any run |
| Kind | exploratory. Stage 1 chooses, on businesses already used; if it goes on, stage 2 builds services on new ones |
| Theses | T17, defined in [`docs/theses.md`](../../docs/theses.md) |
| Research questions | RQ3 Elicitation |
| Scope | Haiku as author of the lines and as chooser. No service is built in stage 1 |

## 1. Verdict per thesis

None: exploratory.

## 2. Design

### Where the idea comes from

An agent read the 35 rules of E23 that a builder never guesses, with the questions of the authors, and reported only counts. The assistant has not read the rules.

| | Asked by no group: 14 | By one: 6 | By both: 15 |
| --- | --- | --- | --- |
| The brief has a strong hint that the rule exists | 4 | 2 | 13 |
| Weak hint | 7 | 4 | 2 |
| No hint | 3 | 0 | 0 |
| Natural in the trade | 13 | 4 | 15 |
| Without the rule the service works, with a default that nobody notices | 14 | 5 | 9 |

**The authors ask where they see a hole.** The other rules leave no hole: the brief reads complete and the service works, with no limit, no exception, and anybody allowed. The last row was defined after reading the data, one of the 14 looks badly marked, and one reader did all of it, knowing which rules had been asked. So this is a guess to test, not a result.

**What speaks against it.** The arm `grid` of E23 already told its authors to look for the simple thing that a builder does without noticing, and it found no more. The difference here is that the author does not choose: it writes the defaults down, up to 40, and another agent chooses.

### Stage 1: choose, on the seven businesses already used

| Item | Value |
| --- | --- |
| Businesses | The three of E06 and the four of E23. **Development: nothing here is evidence.** The idea comes from the four of E23, so the three of E06 are also given apart |
| Arm `silent` | The author writes up to 40 statements of what the service will do because the brief says nothing, each about one exact case: "Nobody has said a maximum, so there is none". The client corrects the ones that are wrong |
| Arm `long` | The control: the plain questions of E06 and E23, up to 40 for each author and not 20. If `silent` wins only because it has more lines, `long` wins as much |
| Authors | Six Haiku per arm and business, in two groups of three: 84 |
| Choice | One per pool, 20 lines, with the chooser of E23: 28 |
| Client | One agent per business marks the pools, with the rule of E23: a line counts when an honest client who reads exactly it has to state the rule whole. For a statement, when the rule says otherwise about that same case |
| Chances | Rules that a builder never guesses, by two groups: 35 and 23 rules, 116 chances |
| Primary measure | What the client reaches with 40 lines: the 20 questions chosen in E23 and 20 more. **`silent` 20 more against `long` 20 more** |
| Other measures | The 20 chosen of each arm alone, the whole pools, the three businesses of E06 apart, dollars |

**What would send `silent` to stage 2.** At least 12 more of the 116 (10 points) than `long` in the primary measure, and more in at least 5 of the 7 businesses.

**What would stop it.** Fewer than 6 more. Between 6 and 11 it is said as it is, and it does not go on without a change.

**If `long` alone reaches 12 more than the 20 questions of E23,** the cheap way out is to ask more, and it is said, whatever `silent` does.

**What the assistant expects.** The 20 of E23 reach about 52 of 116. With `long`, 60. With `silent`, 70.

## 3. Controls

| Control | How |
| --- | --- |
| The marker is the same judge in both arms | The pools of a business are marked by the same agent, in mixed order and without the name of the arm. The form of the lines gives the arm away: it cannot be hidden, and it is a limit |
| The marker agrees with E23 | It also marks the 20 questions chosen in E23. If it differs from the old marks in more than 1 of 10 cells, the difference is explained before anything is used |
| The authors see only the brief | The sandbox hides the repository, as in E23 |

## 4. Results

None yet.

## 5. Deviations

None yet.

## 6. Limits

- **A client that is an agent corrects every wrong line.** A person who reads 20 statements may nod at all of them. Only a person can show that.
- The sample is of rules taken out by lot from briefs that agents wrote.

## 7. What changes

Nothing yet.
