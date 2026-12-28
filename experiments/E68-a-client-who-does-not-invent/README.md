# E68: the sheet again, with a client who does not make up rules

**The sheet is taken: from 63.2% to 72.9%, above in the six pairs, and none loses more than it wins. The goal of 90% is not reached in the mean; two of the six servers pass it.** Reported on 2026-12-28.

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
| Thesis | None: it chooses a station of the line |
| Scope | Claude Code with Haiku, Next.js, servers without screens. Building and vet, which the line has not seen, and rides and foodbank, which it has seen once |
| Proposed by | The assistant, on 2026-12-28. The owner has not confirmed it |
| Dates | 2026-12-28 |

## 1. Question

In [E67](../E67-nine-squares/README.md) the sheet of questions gave 11.1 points and was not taken, because two servers lost too much. Part of that came from the instrument: the client, played by a model, said yes to rules that its own file does not have. With a client who does not do that, is the sheet worth it, and how far does the line get?

## 2. What changes in the client

Before what the client says is heard, another call puts it side by side with the client's file. What agrees stays word for word; what says otherwise is put right; a rule that is not in the file is taken out, also when the client only says yes to a proposal (`--remember`, in [`voice.mjs`](../../bench/line/voice.mjs)). It goes in **both** arms, in the talk and in the sheet.

Tried on three pairs of E67. Two readers counted, by hand, the answers of the sheet that are made up or against the file:

| Pair | Without it | With it |
| --- | --- | --- |
| Library 1 | 3 of 77 | 0 of 80 |
| Canteen 2 | 7 of 80 | 1 of 80 |
| Garage 2 | 4 of 80 | 0 of 80 |

The questions are not the same in both columns. It is a client who knows their business well. A real one is somewhere between the two, and where is not known.

## 3. What is tried

| Arm | What it is |
| --- | --- |
| `talk` | The talk and the build |
| `sheet` | From the same talk, the sheet and the build |

Six pairs: two talks in building and in vet, one in rides and in foodbank. The sheet is the one of E67 with one sentence more at the end for the builder: a limit for some people is not a limit for the others.

**What was tried before and left out.** A station that read each refusal back to the client as a case, [`cases.mjs`](../../bench/line/cases.mjs), which E67 had proposed as the next step. With the old client it left library 1 and garage 2 as they were (75 of 106, 15 of 107) and canteen 2 fell from 72 to 57 of 89. With the new client it made 8 wrong answers of 96, where the sheet made 1 of 240, and took out 4 rules that were real.

**The whole path with the new client, on two businesses that are used up.** One new talk and one new sheet in each:

| Business | `talk` in E67 | `sheet` in E67 | New talk and new sheet |
| --- | --- | --- | --- |
| Library | 84 of 106 | 75 of 106 | 99 of 106 |
| Garage | 65 and 12 of 107 | 93 and 15 of 107 | 88 of 107 |

It is tuning and proves nothing. All that was tried before this design cost 1.71 dollars.

## 4. Controls

| Risk | What is done |
| --- | --- |
| The material is at fault | Building and vet are built once from an order that says everything, and have to pass 95%. Rides and foodbank passed theirs in E65 |
| The new exams are at fault | The hazards of building and vet are new. Each passes a sound server, twice and in reverse, and sees every planted fault (37 and 33) |
| The form of a field decides | In garage, the annex did not say in how much detail a field of time comes. In these four, somebody apart checked every field before the arms |
| The machine | A session in which something is killed for lack of memory is done again, whatever its result |

## 5. Rule, fixed now

Rules and hazards together, each server with its share.

1. **The station is taken** if `sheet` is above `talk` by 8 points or more in the mean of the six pairs, above in at least 5 of them, and none ends with more than 5 tests fewer than its `talk`. In E67 the tests lost were counted without those won; 12 of the 25 were lost by chance, between two builds of the same text, so here the balance is counted.
2. **The goal**, 90%, is said apart: reached or not by the mean of `sheet`.
3. 3 dollars at most, with the controls and without the tuning. Nothing starts from 2.75 on. If the money ends before the last pair, five pairs count and it has to be above in 4.
4. How many questions each client had to answer is told together with the result.

**What the assistant expects:** `talk` 70%, `sheet` 83%. The first yes, the goal no. It has been too optimistic nearly every time.

## 6. The control of building, written before any talk in it

Vet passes its control with 87 of 90. **Building does not at the first try: 78 of 87, 89.7%.** Eight of the nine tests fail because one call answers another success status than the general convention of the annex, and one because of something the order says plainly. With those two points put right on a copy, it passes the 53 of its exam of rules. Whoever prepared it found nothing wrong in the order or in the exam.

A status is a form and not a rule, so the annex now says it in the row of each call, and the control is built once more. If it does not pass 95%, building is left out and its two pairs go to rides and foodbank. No talk or build of an arm had started in building when this was written; those of the other three had.

## 7. Results

All in [`data/marks.csv`](data/marks.csv). Nothing was killed for lack of memory in any session.

**The controls pass**, building at the second try. From an order that says everything: vet 87 of 90 and building 86 of 87. The first try of building, 78 of 87, is kept in `data/raw/building-whole-first.*`.

| Pair | `talk` | `sheet` | Difference | Won | Lost | Questions answered |
| --- | --- | --- | --- | --- | --- | --- |
| Building 1 | 80.5% | 90.8% | 10.3 | 11 | 2 | 57 of 80 |
| Building 2 | 79.3% | 86.2% | 6.9 | 8 | 2 | 70 of 80 |
| Vet 1 | 21.1% | 25.6% | 4.4 | 4 | 0 | 56 of 80 |
| Vet 2 | 63.3% | 74.4% | 11.1 | 13 | 3 | 54 of 80 |
| Rides 1 | 62.8% | 66.3% | 3.5 | 5 | 2 | 55 of 79 |
| Foodbank 1 | 72.4% | 94.3% | 21.8 | 19 | 0 | 59 of 80 |
| **Mean** | **63.2%** | **72.9%** | **9.7** | 60 | 9 | 351 of 479 |

By the rule of section 5:

1. **Taken.** 9.7 points where 8 were asked for, above in 6 of 6, and no server ends below its `talk`.
2. **The goal of 90% is not reached.** The mean is 72.9%. Building 1 and foodbank 1 pass 90%.
3. 2.73 dollars, controls included.
4. The client had 80 questions to answer in each talk and answered 58 or 59. That is a lot for a person.

The assistant expected 70% and 83%, the first yes and the goal no. It was right on both verdicts and about 10 points too high on `sheet`.

## 8. Where the rest is lost

Two readers, apart from who wrote this, looked for the root of the 144 tests that fail in the six servers with the sheet. They read the code and ran nothing, so these counts are approximate.

| Where | Tests | What it is |
| --- | --- | --- |
| **A limit put on somebody to whom it does not apply** | 62, all in vet 1 | Two kinds of people do the same action, and the conditions that the order says for one were put on the other. The client's file says plainly that they do not hold for them. Neither the talk nor the sheet asked. Most of that exam needs that action first |
| **Something that the workshop put in the order by itself** | 22, all in rides 1 | A step that everything else has to wait for. The order says that it was the workshop's idea, and the sheet took it as already said |
| Points that nobody asked | About 45 | A few tests each. In at least 5 cases the question was written and was cut from the sheet for lack of room |
| Two calls at the same moment | 6 | The builder did not lock what it had read |
| The rest | About 10 | The builder did something else than what was written |

- **It is the same wall as garage 2 in E67**: a limit written for one kind of person and put on all. The sentence at the end of the order that warns against it did not avoid it.
- **In vet 2 the same talk station did find it**, because it ended by asking whether something was missing, and the client said it. In vet 1 it did not ask.
- One hazard of vet asks for something that the client's file does not say. It is the material's fault and is in both arms.
- Of the 9 tests lost against the talk, 7 or 8 are chance between two builds.

## 9. What comes next

Proposed by the assistant on 2026-12-28, and to be tried in businesses that the line has not seen:

1. The sheet asks first, and nothing cuts it, whom each limit binds and how is what the workshop put in the order by itself. At the end, what nobody asked.
2. A piece for what is the same in every business: whatever writes in the database does it one at a time.

## 10. Limits

- Six pairs, four businesses, one model, and a client who is a model that remembers its file well. A person may answer 80 questions worse, or not at all.
- Rides and foodbank had been seen once by the line, and building and vet not.
- One build in each arm.

## 11. Correction of 2026-12-28, after the report

The column "Questions answered" of section 7 counts as an answer whatever is not a question mark. With `--remember`, most of what it counts says in words that the client has no rule for that, or does not know. Counted by those words, about 310 of the 479 questions got no rule:

| Pair | Questions | No rule, or does not know | Say something |
| --- | --- | --- | --- |
| Building 1 | 80 | 52 | 28 |
| Building 2 | 80 | 53 | 27 |
| Vet 1 | 80 | 49 | 31 |
| Vet 2 | 80 | 55 | 25 |
| Rides 1 | 79 | 57 | 22 |
| Foodbank 1 | 80 | 44 | 36 |

The marks and the verdict do not change. It does change what the sheet costs a person: two of every three questions were not needed. It also left the order with a fault: "no rule" went in as an answer, and an idea of the workshop that the client had just denied stayed in the order above it.
