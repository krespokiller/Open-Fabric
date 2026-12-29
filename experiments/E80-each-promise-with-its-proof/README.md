# E80: each promise of the order with its proof

**Running.** Designed on 2026-12-29, before the station was run.

| Field | Value |
| --- | --- |
| Status | `running`, exploratory |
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
