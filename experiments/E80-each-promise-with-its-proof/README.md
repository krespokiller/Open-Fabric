# E80: each promise of the order with its proof

**Reported on 2026-12-29: not taken.** 63 of 110 promises worked whole before and 83 after, but 4 that worked stopped, and the rule allowed 3. Designed the same day, before the station was run.

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
| Thesis | None: it qualifies a station of the line |
| Scope | One large application with screens, made by the whole line from the order of a person: the administration of residential buildings. Claude Code with Haiku |
| Proposed by | The assistant, station, design and rule. The owner has not confirmed it |

## 1. Why

`make.mjs` had finished its first large application: 24 sessions, 2.38 dollars, the gate open, 187 remarks about its screens answered. Then an examiner that had not taken part tried on a phone, one by one, the 110 things that the order promises:

| | Of 110 |
| --- | --- |
| Works | 65 |
| Works in part | 31 |
| Does not work | 8 |
| Is not there | 6 |

A button that always fails, a file that breaks the page, a rent that nobody can confirm because the server knows how and no screen offers it. Two stations had been told to go through the order "sentence by sentence". **Nobody saw whether they did, and the gate did not ask.**

## 2. What is tried

What worked with the pictures: each thing has a number, and each number has to get an answer that can be checked.

1. A model lists what the order promises, sentence by sentence (`promises.mjs`). Here, 159 from 117 sentences.
2. In heaps of 10, a session does each one on the screens as that person, builds what is missing, and leaves a proof: a small program that does it again by pressing and writing (`requests/prove.md`).
3. The gate runs all the proofs on a new database (`proofs.mjs`), and stays closed for a number that has no proof and no reason.
4. A model that has not built it, and only knows the promise, looks at the proof and at the picture of the end, and says whether it was kept. What it does not take goes once more to a session, with the reason.

The sessions do not know that there was an examiner, nor what it found.

## 3. What is measured

A **new** examiner receives the two applications, before and after, with names drawn by lot, and the 110 promises of the first examiner without their marks, and tries each one in both. The first examiner's marks are not used for the comparison.

It is also counted how much the station believes of itself: of the promises that the model takes as kept, how many the examiner does not.

## 4. Rule, fixed now

It is taken, and enters `make.mjs` for every application, if

1. at least 20 more of the 110 work whole;
2. no more than 3 that worked stop working whole;
3. no new fault of money or permissions appears;
4. it costs 3 dollars at most.

**What the assistant expects:** from about 65 to about 90, 4 lost, 2.70 dollars, and the model that judges taking one in ten that is not so.

## 5. Limits known beforehand

One application, whose faults were known to who wrote the station. That it works in general can only be said with others. The faults that are not in the order (somebody who has no account answering for a resident, the same payment twice) are not looked for here, except where the order speaks of them.

## 6. Changed before any result, 2026-12-29

The first heap was of 20 promises, and the station was stopped after it (0.25 dollars, which count). The session proved 12, among them two real faults that it put right, gave a reason for one, and **said nothing of the other 7**: the same hole that the station was made to close. So the heaps are of 10, the gate does not open for a number without an answer, a proof can begin on a phone in which nobody has gone in, and a heap that does not pass the gate after two mends is left out and counted as not kept, in place of stopping the line. It begins again from the application of before, with the same list.

## 7. The instrument was corrected on the way, 2026-12-29

After the first twenty, the model that judges had taken 8 of 20, and its reasons were read. Some were faults of the instrument, and one was a finding:

- It was not given the files that the proofs share, and it refused four because it could not read them. Now they go with them.
- A list of 600 apartments was one picture so tall that nothing could be read. Now a page goes in pieces.
- **12 of the 20 proofs went to the screen by writing its address**, which hides that there may be no way to get there. Now whoever is already in cannot do it.

The twenty were run again on foot, without another session: 8 go through, the model takes the 8, and the other 12 wait. From here each promise is tried once before any is tried twice. What was spent before counts: the limit of 3 dollars is for all of it.

## 8. A cost that was counted as zero, 2026-12-29

The session of the fifth heap was cut at 60 minutes. One that is cut does not say what it cost, and the limit counted it as nothing. Its cost is now worked out from the transcript (`bench/line/cost.mjs`): 0.25 dollars. In 365 sessions of known cost, nine of each ten come out between 8% under and 36% over, and all of them together 10% over.

The line goes on with that cost inside the limit. With about 0.30 dollars for each heap, mends included, it is expected to try 90 of the 159 promises and not all of them.

## 9. The blind examiners, fixed before the station ended, 2026-12-29

Not one examiner but two, each with half of the 110 promises, so that nobody is tired at the end. Each has both applications, with names drawn by lot, from the same clean copies without the papers, the proofs or the pictures of whoever built them, on databases of their own with the same sample data. They try each promise in both, one right after the other, beginning with one in the odd numbers and with the other in the even ones, and before writing two different marks they try both again. They may not read the code.

The marks of the first examiner for the application of before are kept, and are used for one thing only: to say how much two examiners differ on the same application. That is what a difference between before and after has to be compared with.

## 10. How the station ended, written before the examiners answered, 2026-12-29

It ended by money, as expected: ten heaps, 100 of the 159 promises, about 2.85 dollars with the judge and what was spent before. The 59 of the end were never tried.

| Of the 100 | |
| --- | --- |
| The model that judges takes them as kept | 54 |
| It refuses them | 33 |
| Wait since section 7, because their proof wrote addresses; no session has tried them again | 12 |
| Left with a reason: it needs an account of somebody else | 1 |

The 33 reasons were read by the assistant and put in three groups:

| Why it was refused | |
| --- | --- |
| The proof may well do it, but the picture is of another moment, another screen or another person | 23 |
| The proof leaves out a step of the promise | 8 |
| The picture shows the application contradicting itself: a decision approved without a quorum, a date that does not agree with its count of days | 2 |

**Most of what the judge refuses says nothing about the application.** The picture is taken when the proof ends, and all the proofs share one database and are asked not to break the others: so a proof changes a figure, sees it, puts it back, and only then is the picture taken. The fault is in the design of the station. The picture has to be taken at the moment when what was promised is seen. That is a proposal, and it is not tried here.

One more thing was found when the application was set up for the examiners: a session had written the port 8121 inside the command that starts it, because that was where the gate listened, and since then the application ignores the port that it is given. The gate cannot see it, because it always asks at that port. For the exam, the same server was started with another port and nothing else was changed.

It will also be counted, with a table that joins the 159 promises and the 110 of the exam made by somebody who does not know what was kept or refused, how many of the 54 the examiners do not find whole, and how many of the 33 they do.

## 11. Result, 2026-12-29

The two examiners tried the 110 in both applications. Neither knew which was which.

| Of 110 | Before | After |
| --- | --- | --- |
| Works | 63 | 83 |
| Works in part | 32 | 24 |
| Does not work | 7 | 1 |
| Is not there | 8 | 2 |

24 began to work whole and 4 stopped.

| Rule | Asked | Came out | |
| --- | --- | --- | --- |
| More that work whole | 20 or more | 20 | Met, with nothing to spare |
| That stopped working whole | 3 at most | 4 | **Not met** |
| New faults of money or permission | None | One: the second owner of an apartment is refused the vote that the order gives them | **Not met** |
| Cost | 3 dollars at most | about 2.85 | Met |

**It is not taken as it was tried.** The assistant had expected 90 and 4 lost.

**Is the 20 more than chance?** The first examiner and the new ones looked at the same application of before: they agree on whole or not whole in 94 of 110, and their totals are 65 and 63. The difference is ten times that one. If nothing had changed, 24 against 4 would come out about twice in ten thousand.

### Where the gain is

Each promise of the station that is the same as one or more of the exam (81 of 159):

| What happened to it in the station | | Whole before | Whole after |
| --- | --- | --- | --- |
| Tried | 62 | 38 | 55 |
| Never tried, the money ran out | 19 | 13 | 12 |

What the station went through got better, and what it did not go through did not.

### The judge says nothing

| The judge | | Whole for the examiners |
| --- | --- | --- |
| Took it as kept | 31 | 27 |
| Refused it | 23 | 21 |

The assistant had expected it to be wrong in one of ten that it takes. It was in 4 of 31, near that. But of those that it refuses, 21 of 23 were whole: **what it says does not separate what works from what does not.** Section 10 says why: it was looking at a picture of another moment. A second round on what it refuses would have been money spent on what already worked.

### What was broken, and why

Three of the 4 lost are one fault. The order says in one place that each apartment has one vote, and 200 lines below, in an answer of the client, that any of its owners can vote and that the last vote counts. The list of promises was made sentence by sentence, forty at a time, without the rest in sight. From the first sentence it wrote that the second owner is told no. A session found that the application did not do that, and "put it right". **The station did exactly what it was asked, and what it was asked was false.** Whoever joined the two lists found three such promises among the 159.

The other one is a link to a page of the administration that was put in front of every resident, so that a proof could get there on foot.

### Money and permissions

Three serious faults of before are gone: the payments of the bank multiplied by 100, the rent that went to the key of the building, and the rent that nobody could confirm. These are in both applications, and the station did not find them:

- An administrator of one building can add anybody's phone, read the code to go in, and enter as that person, also in another building.
- An administrator confirms a rent by correcting it.
- Money that the bank gives back stays counted, and a payment with an unknown reference is an error that nobody is told about.
- An answer by WhatsApp can fall on another visit.
- A vote closed without a quorum is called approved.

The list only has what the order says must happen. None of these is a sentence of the order.

## 12. Limits

- One application, and the faults that it had were known to whoever designed the station.
- The sample data were not the same in the two: the station adds people and things of days ago to the seed. At least one mark (53) may come from that.
- One examiner stopped a command by its name and not by its number, against the instructions. The servers and the database were seen to go on.
- The examiners are models. No client has tried it.

## 13. What follows, proposed

1. The list is read again against the whole order before anybody builds from it, and what an answer contradicts is corrected or taken out.
2. The picture is of the moment (done after this run, not tried yet).
3. A judge that does not separate is not used to send work back, until it is seen to separate.
4. The faults of money and permission need a station of their own, that asks what nobody promised.

Data: [`data/exam.csv`](data/exam.csv), one line for each promise of the exam (W whole, P in part, N does not work, A is not there), and [`data/station.csv`](data/station.csv), what the judge said of each promise of the station and which ones of the exam it goes with.

**Correction, 2026-12-30.** Above it is said that the examiners agree with the first one (65 and 63), and so that the ruler is firm. In [E82](../E82-what-was-left-and-what-nobody-promised/README.md#the-ruler-moved) two others marked the application that ended this experiment, the same files, and found 68 whole and not 83. The difference of 20 was measured by the same people at the same time and stands. The 83 does not stand as a total. The explanation given in section 10 for why the model that judges does not separate (when the picture is taken) was put right there, and the model still does not separate.
