# E24: The rules nobody asks about

**A list of 60 lines finds more than 20 questions, and still misses four rules of every ten.** On four businesses that nobody had used it reaches 58 of 96 of the rules left out of the brief (60%), and the 20 chosen questions of [E23](../E23-what-to-ask/README.md) 39 (41%). The difference is what was asked for, and the level is not: the criterion wanted 65%. **So it is not supported, and it is not refuted.**

**With 20 lines, the 20 questions of E23 are better:** 41% against 33% for the first 20 of the long list. The length does the work, not the order.

**Saying the defaults aloud does no better than asking more questions.** The idea was to say what the service will do when nobody says otherwise, so that the client corrects it. With 40 lines for the client it reaches 64 of 116 chances and plain questions 62. It adds something only in the long list.

| Field | Value |
| --- | --- |
| Status | Stages 1, 1b and 2 `reported` (exploratory). Proposed by the assistant on 2026-12-24, before any run |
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

### Stage 1 (2026-12-24)

84 authors, 1.08 dollars, and 28 choices, 0.54. An author wrote 38 statements or 34 questions on average, and a pool has 75 to 119 lines. Rules that a builder never guesses and that the client reaches:

| Lines that the client reads | Clinic, of 12 | Lockers, 16 | Building, 18 | Canteen, 14 | Library, 18 | Car workshop, 18 | Campsite, 20 | All, of 116 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| The 20 of E23 | 5 | 6 | 10 | 10 | 8 | 8 | 4 | 51 |
| Those and 20 of `long` | 5 | 7 | 11 | 11 | 10 | 10 | 8 | **62** |
| Those and 20 of `silent` | 5 | 9 | 15 | 11 | 10 | 8 | 6 | **64** |
| 20 of `long` alone | 3 | 6 | 8 | 10 | 8 | 5 | 4 | 44 |
| 20 of `silent` alone | 2 | 7 | 10 | 6 | 7 | 5 | 2 | 39 |
| The whole pool of `long` | 7 | 7 | 13 | 13 | 12 | 12 | 12 | 76 |
| The whole pool of `silent` | 7 | 8 | 13 | 11 | 12 | 9 | 11 | 71 |
| Everything together | 8 | 10 | 15 | 13 | 14 | 13 | 15 | 88 |

**The criterion, as it was written.**

| Condition | Result | |
| --- | --- | --- |
| `silent` goes on: at least 12 more than `long`, and more in 5 of 7 businesses | 2 more, and more in 2 of 7 | No |
| `silent` stops: fewer than 6 more | 2 more | **It stops** |
| Asking more is the cheap way out: `long` reaches 12 more than the 20 of E23 | 11 more | No, by one |

- **The cause that was read in the data did not hold as a cure.** In the four businesses it came from, `silent` does worse than `long`, 35 against 39. In the three older ones it does better, 29 against 23, in two of them.
- **More lines from each author do reach more.** In the four of E23 the pool of 50 to 60 questions held 36 of 70, and the one of `long`, with 75 to 116, holds 49. The marker is another agent, but on the lists that both marked they agree.
- **A longer pool is harder to choose from.** 20 out of the pool of `long` reach 44, and 20 out of the shorter one of E23 reach 51. A blind choice would reach 31, and 27 among the statements, so the chooser does add something.
- **28 of 116 are in no line of any arm,** after some 210 new lines per group.
- **The assistant expected** 52, 60 and 70. The third was wrong.

### Stage 1b: how many lines are worth it (designed on 2026-12-24, before any choice)

Stage 1 leaves 88 of 116 chances written down and 62 to 64 within 40 lines. No new marks are needed: the choice is by number.

| Item | Value |
| --- | --- |
| Pools | `long`, about 100 questions. `mixed`, those and the ones of `silent`, in turns, about 210 lines |
| Who chooses | One Haiku, two steps. First it groups the lines that are about the same thing and keeps the best one of each. Then it puts the 60 best in order |
| Runs | One per pool, group and business: 28 |
| Measure | Chances reached with the first 20, 40 and 60 lines, of 116. That is the curve of what each line that the client reads is worth |
| Controls | A blind choice of the same size, worked out exactly. The 62 of stage 1 with 40 lines |
| What would send it to new businesses | 60 lines reach at least 75 (65%), with either pool. If both do, the one with more, and with a difference under 4, `long`, which costs half |
| What would stop it | Fewer than 68 with both. Then a list before building has a ceiling near 60%, and the way out is to find the missing rules after the first service is built |

**The assistant expects** 60 lines to reach 70 with `long` and 72 with `mixed`: neither passes.

### Result of stage 1b (2026-12-24)

28 lists, all with 60 different numbers, 0.74 dollars. Chances reached, of 116; between brackets, a blind choice.

| Pool | First 20 | First 40 | **First 60** | The whole pool |
| --- | --- | --- | --- | --- |
| `long`, 75 to 116 lines | 40 (31) | 63 (51) | **73** (64) | 76 |
| `mixed`, 180 to 234 | 35 (28) | 64 (47) | **77** (59) | 88 |

- **`mixed` passes the 75 and `long` does not,** so `mixed` goes to new businesses. The margin is 2, and so many looks at the same seven businesses make a pass easier: only new ones count.
- **`silent` is worth something after all, but only with room.** With 20 and 40 lines it adds nothing. With 60, 4 more.
- **For 20 lines the short way is better.** The chooser of E23, on the questions of `ask`, reaches 51; the first 20 of these lists, 35 and 40.
- **The assistant expected** 70 and 72, and that neither would pass.

### Stage 2: the 60 lines on new businesses (designed on 2026-12-24, before any brief)

No service is built. In E06 and E23 every rule that was asked got built, 224 of 224, so what is in doubt is the list and not the builder.

| Item | Value |
| --- | --- |
| Briefs | Four businesses that no experiment has used: a driving school, a laundry, a theatre and a food bank. Independent authors with the assignment of E23. A draw takes out 12 rules of each (`cut.mjs`, seed `E24`) |
| Arms | `chosen`: the 20 of E23, chosen among the questions of three authors with up to 20 each. `sifted`: the first 60 lines of `mixed`, from three authors of `long` and three of `silent` |
| Groups | Two of each arm and business. One choice for each, none repeated |
| Client | One agent per business marks all the lists, mixed and without the name of the arm, with the assignment of stage 1 |
| Measure | Omitted rules reached, of 96 chances: 48 rules by two groups. All of them, because nobody builds these from the brief alone and so nobody knows which ones a builder guesses |
| Also | The first 20 and the first 40 of `sifted`. Dollars |

**What would support the 60 lines.** `sifted` reaches at least 65% of the chances, at least 10 points more than `chosen`, and is not behind in any business.

**What would count against them.** Less than 5 points more than `chosen`, or less than 55%. Between the two it is said as it is.

**What the assistant expects.** What the seven used businesses give when all the omitted rules are counted: `chosen` 50%, `sifted` 67%.

**What it cannot say:** whether a person would read 60 lines with care.

### Result of stage 2 (2026-12-24)

72 authors, 0.83 dollars, and 16 choices, 0.39. Omitted rules reached, of 24 per business:

| | Driving school | Laundry | Theatre | Food bank | All, of 96 |
| --- | --- | --- | --- | --- | --- |
| `chosen`, 20 questions | 12 | 7 | 11 | 9 | **39, 41%** |
| `sifted`, the first 20 lines | 9 | 6 | 11 | 6 | 32, 33% |
| `sifted`, the first 40 | 14 | 7 | 12 | 9 | 42, 44% |
| `sifted`, all 60 | 19 | 13 | 14 | 12 | **58, 60%** |

| Condition | Result | Met |
| --- | --- | --- |
| At least 65% of the chances | 60% | No |
| At least 10 points more than `chosen` | 20 points | Yes |
| Not behind in any business | Ahead in the four | Yes |

- **By the criterion it is in between, and it is said as it is.**
- **New businesses give less than the used ones,** in both arms: 41% against 50%, and 60% against 67%. That is why stage 1b was not enough.
- **The last 20 lines bring more than the 20 before them,** 16 against 10. The order of the list does not put the useful ones first.
- **The assistant expected** 50% and 67%.
- One marker says that it was a little more generous with statements than with questions. That favours `sifted`. It was the one of the driving school; without that business it is 39 of 72 against 27, 17 points.

**Controls of stage 1.** The new marks of the 20 questions of E23 agree with the old ones in 165 of 168 cells, by list and rule.

## 5. Deviations

None yet.

## 6. Limits

- **A client that is an agent corrects every wrong line.** A person who reads 20 statements may nod at all of them. Only a person can show that.
- The sample is of rules taken out by lot from briefs that agents wrote.

- The markers read a rule with several parts strictly: a line that touches one part does not count. The arms may differ in how often they split a rule.

## 7. What changes

- `silent` does not go on.
- Authors are asked for up to 40 questions, not 20: 1.3 cents per author against 1.1.
- **No list so far finds everything.** After three ways of writing, two of choosing and up to 60 lines, four of ten forgotten rules stay out. The assistant proposes to stop improving the list and look at what happens after the first service exists: [E25](../E25-late-rules/README.md).
