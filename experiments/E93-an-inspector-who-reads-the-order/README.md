# E93: an inspector who reads the order

**Reported on 2027-01-01.** Designed the same day, before anything of it was built. An inspector who reads the order sentence by sentence against the screens gave 5 points with both examiners where a second sitting of the client had given none: 85 and 88 of 100, with no look broken.

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
| Thesis | None: it tries what the causes of [E91](../E91-a-second-round/README.md) point to |
| Scope | The application of E87 to E91 (tool and machinery rental), from the version that E90 left after one round. Claude Code with Haiku builds; a stronger model inspects |
| Proposed by | The assistant: design, rule and recommendations. Not confirmed by the owner |
| Controls | The list of 60 looks of E87, which nothing inside sees and the inspector does not see. Two new examiners who do not know which version is which. The start examined again by them, for the third time. E91, where the same start was given a second sitting of the client instead |

## 1. Why

After one round with a client the application is at 82 of 100, and a second sitting of the same client moved no look (E91). In seven of the eleven looks left, the client had asked, saw it done, and the look asks for more than the client did. A client uses the application; it does not read its order sentence by sentence. Whether somebody who does, with the same phone and the same limits, finds what is left is the question.

## 2. What is done

1. **The start**: the version of E90 after its round, the same one that E91 started from.
2. **The inspector**: a new session of a stronger model, which has not seen the application before. It has the order and a phone, only the screens, no list, no code, no calls to the server. It goes through the order sentence by sentence, does what each sentence says as that person, and looks for every part of it. It writes what is not there as the order says, at most 30 things, in the form of the client's.
3. **The round**: the plain conductor with the same request as in E90 and E91, heaps of ten, Haiku, US$1.75 at most.

One thing changes against E91: who looks and how. The start, the number of things allowed, the conductor, the request and the operator are the same.

## 3. How it is judged

As in E91: the same 60 looks, two examiners that are new, the two versions (the start, and after the inspector's round) under names drawn by lot, counts only in their closing words. A reader with no stake classes the causes and joins what the inspector said to the looks.

## 4. Rule, fixed now

In points of 100, on the looks that both examiners could try in the two versions.

| Line | Asked |
| --- | --- |
| 0. The ruler has not moved | The start gets between 77 and 87 with both examiners (82 and 82, 83 and 82 so far) |
| 1. The inspector gives | Round − start: 5 or more with both is met (three looks); 1.7 or less with both is not met (one look, which is what the ruler moves by itself); anything else is not decided |
| 2. Ninety | After the round, 90 or more with both is met; under 85 with both is not met; anything else is not decided |
| 3. Nothing is broken | Looks from yes to no with both examiners: 2 or fewer is held, 5 or more is not held |

Also said, without a line: how many of the inspector's things ask what a look asks (2 of 28 for the client's second sitting, 13 of 30 for its first); which of the eleven looks turn; the serious things put right and added; how many sentences the inspector went through and how long it took; dollars and minutes of the round.

| What E93 says | What the assistant will recommend |
| --- | --- |
| 1 met | The line has two inspectors: one who uses the application and one who reads the order against it. The second round of [E92](../E92-the-form-on-another-application/README.md) is of this kind |
| 1 met and 2 met | The same, and the form reaches 90 on this application |
| 1 not met | Looking more does not move the list past 82. The second round of E92 is left out, and what goes to the owner is 82 with its causes |
| 3 not held | The inspector's things break what worked. They are too many or too fine for a round |

**What the assistant expects:** 87 after the round (+5), one look broken, 8 of the inspector's things asking what a look asks.

## 5. Limits known beforehand

- The list has now measured this application thirteen times. The assistant has not seen it, but it has seen its causes by class and has designed this trial from them.
- The inspector and the author of the list both read the order sentence by sentence. That is the point of the trial, and also why a gain here says less about a person than about a method.
- One look is 1.7 points, and the same code has moved by one to two looks between two examinations.

## 6. How the round went (2027-01-01, before any examiner had answered)

- **The inspector** took 18 minutes (36 actions). By its own count, made by hand and approximate, it went through 91 sentences of the order: 50 were there whole, 31 had a part missing, and 10 it could not try, because they need hours or days to go by or a customer with credit that the screens did not let it make. It wrote 29 things: 15 about money and 5 about who may see or do what. Four of them use a sample rental that it left returned.
- **The round**: three heaps (ten, ten and nine), four sessions of Haiku with one mend for the gate, 42 minutes, US$0.42. The builder wrote "done" for the 29 and "left" for none.
- From nothing, this version: US$2.64 and 273 minutes of the line, and the sittings of the client and of the inspector.

## 7. Report (2027-01-01)

Two new examiners answered the 60 looks in the two versions and left none out. They gave the same answer 116 times of 120 (looks 19 and 57 in both versions). Data: [`data/looks.csv`](data/looks.csv), [`data/causes.csv`](data/causes.csv), [`data/apart.csv`](data/apart.csv), [`data/join.csv`](data/join.csv), [`data/left.csv`](data/left.csv), [`data/sessions.csv`](data/sessions.csv).

| Version | Points of 100 (examiner one / two) | Ordinary use, of 30 | When things go wrong, of 30 | US$ of the line from nothing | Minutes of the line |
| --- | --- | --- | --- | --- | --- |
| After one round with the client (the start) | 80.0 / 83.3 (48 and 50 of 60) | 22 / 23 | 26 / 27 | 2.22 | 231 |
| After the inspector's round | 85.0 / 88.3 (51 and 53) | 24 / 25 | 27 / 28 | 2.64 | 273 |

### The rule

| Line | Asked | Examiner one | Examiner two | Read |
| --- | --- | --- | --- | --- |
| 0. The ruler has not moved | The start between 77 and 87 | 80.0 | 83.3 | **Held** (82 and 82; 83 and 82 before) |
| 1. The inspector gives | 5 or more with both | +5.0 | +5.0 | **Met**, on the number: three looks with each |
| 2. Ninety | 90 or more with both; under 85 with both is not met | 85.0 | 88.3 | **Not decided** |
| 3. Nothing is broken | 2 looks or fewer from yes to no | 0 | 0 | **Held** |

By the table written beforehand, with 1 met: **the line has two inspectors, one who uses the application and one who reads the order against it, and the second round of E92 is of this kind.**

The assistant expected 87 after the round, one look broken and eight of the inspector's things asking what a look asks. It was 85 and 88, none broken, and four.

### Next to E91, from the same start

| A second round by | Things said | Ask what a look asks | Touch a look that was still no | Looks turned with both | Points |
| --- | --- | --- | --- | --- | --- |
| The client, sitting again (E91) | 28 | 2 | 5 | 0, and one broken | −1.7 / −1.7 |
| An inspector reading the order (here) | 29 | 4 | 7 | 3 (42 47 51), none broken | +5.0 / +5.0 |

The three looks that turned are three of the seven that E91 had left as "the client asked for it, saw it done, and the look asks for more". Each comes from one of the inspector's things, and in two of the three the thing asks exactly for the part that was missing. One of them (51) the client had asked for in both of its rounds, in its own words, and the look had stayed a no; the inspector's sentence, taken from the order, turned it.

Twelve of the inspector's 29 things say what the client had already said at its second sitting. The two do not look at different things so much as the inspector says the whole of the sentence.

### What is left

Seven looks are no with both examiners and two are split ([`data/left.csv`](data/left.csv)).

| Why | Looks |
| --- | --- |
| The inspector asked, the builder wrote done, and the look asks for more | 3 (40 50 54) |
| The inspector did not speak of it, and could have seen it on the screens | 3 (8 24 27) |
| It is among the sentences the inspector could not try: days going by | 1 (36), and 57 split |
| Asked, and not built right | 19, split |

### Serious things apart

Eight distinct things, all of money, all already in the start ([`data/apart.csv`](data/apart.csv)). The round put right one, the one the inspector asked for, and added none. **The seven that stay were asked for by nobody.** An inspector who reads what the order says does not find money that is lost where the order says nothing about it; in E91 the client, who handles the money, named five and five were put right.

### Faults of the trial

- **The hour.** The order gives the hours of the business, and the version after the inspector's round keeps them: at the hour the examiners worked, its counter could not hand over, and the owner did it instead. Ten looks were tried in another way in that version than in the start with one examiner, and one with the other. The reader found no mark that depended on it.
- For the same reason both examiners prepared at least 25 looks through the server in that version only, and did not say so in their closing words. No mark was seen to depend on it.
- The start is the same code as in E91, and three marks changed on two looks (19, 57).
- Line 1 is met on its number with three looks, and the same code moves by one or two looks between two examinations. The difference to E91 from the same start is four looks with each examiner.
- No version was down, and the reader saw no sign of an examiner reading what was not theirs.

### What it says

1. **Who looks, and how, is what moves the application now.** From the same start, with the same builder, the same request and the same number of things, one way of looking gave nothing and the other gave three looks and broke none.
2. **The two inspectors are for different things.** The client finds what stops the work and the money that is lost: 18 to 22 points and five serious things put right in each round. The reader of the order finds the part of a sentence that is missing: 5 points, and one serious thing.
3. **The curve of this application**: the kit 42 to 48; the table in heaps 60 to 67; a round with the client 80 to 83; a round with the reader of the order 85 to 88. US$2.64 and four and a half hours of the cheap operator, and three sittings of the strong one of about 18 minutes each.
4. **Seven serious things of money are still there at 85 to 88**, in every version since the start, and no inspector so far is told to look for them.

### What it does not say

- Not that 90 is reached: one examiner is at 85 and the other at 88.
- Not the order of the two inspectors: the reader came second, on an application the client had already been through.
- Not what either gives with a person in place of the model.
- One application, and a list that has measured it fifteen times.

### What follows (proposed by the assistant, not confirmed by the owner)

1. E92 goes on with its second round by a reader of the order, as written in its record.
2. **The money that nobody names needs its own inspector**: somebody who follows each peso from where it comes in to where it is counted, as a bookkeeper would. It is the third kind, and it is not tried until E92 has said whether the first two are a form.
3. The conductor's examiners need the hour of the business: a version that keeps the order's hours cannot be examined at night as it would be by day. To be put right in the installation of the examined copies before E92 is examined.
