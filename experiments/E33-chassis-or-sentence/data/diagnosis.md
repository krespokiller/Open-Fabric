# Why 36 of the 84 services are not whole

Read from code, exams and transcripts after the result, by an assistant that saw the arms. It does not change the verdict.

## 1. The 64 failed checks

Rules 28, hazards 20, rough treatment 16.

| Cause | `sentence` | `chassis` | `scratch` | Fault |
| --- | --- | --- | --- | --- |
| A clear rule done wrong or forgotten | 17 | 5 | 1 | Agent |
| A rule that the brief leaves open | 4 | 1 | 1 | Exam |
| Lists cut in pages | 0 | 12 | 0 | Library's page |
| A repeated call gets the old answer, against the brief | 0 | 2 | 0 | Agent and library |
| Server error for a value too long or large | 4 | 0 | 1 | Agent |
| Server error for who loses a race | 3 | 0 | 1 | Agent |
| A race that breaks a limit | 1 | 0 | 1 | Agent |
| Slow callers keep others out | 5 | 0 | 1 | Agent |
| Keys readable in the database | 3 | 0 | 0 | Agent; the brief is silent |
| No recovery if the database is late | 0 | 0 | 1 | Agent |
| **Total** | **37** | **20** | **7** | |

**The exam has one error.** One salon check fails in six services. The six took the brief literally; the wider reading is only in the exam's notes. The other rules that fail in several arms are clear in the brief.

## 2. Dates that do not exist

All six exams ask about them. **No service fails: 0 of 36, 0 of 36, and 0 of 12 from scratch.** The mistake of E30 is not here.

## 3. The long lists

The library's page says that a list that grows goes in pages. The briefs promise the whole list. Seven of 36 agents followed the page. Six use pages of 100 and fail; the seventh uses 500 and passes with the same defect.

Their answers do say that there is more, in a field that the brief does not have, and the check does not look at it. Nor would whoever knows only the brief. The code of the library is correct: **the fault is one line of its page, repaired in one place.**

The six marketplace hazards that the chassis fails are this same fault, in two services.

## 4. Slow callers

**The library prevents it by design:** it reads the whole call before it takes a connection to the database. The services that fail do the opposite. One more of `sentence` has the mistake at two addresses and passes, because the check does not go there. In all: 6 of 36, 1 of 12 from scratch, none of the chassis.

## 5. The cost

| Median | `sentence` | `chassis` |
| --- | --- | --- |
| Dollars | 0.143 | 0.344 |
| Dollars, all at the low price | 0.083 | 0.105 |
| Requests to the model | 21 | 26 |
| Of them, over 100,000 tokens of context | 7 | 17.5 |

Above 100,000 tokens of context, each token seems to cost five times more. This comes from fitting the 84 bills, not from a price list. (The list price says the same, noted by the assistant: 0.10 and 0.50 dollars per million up to 100,000 tokens, 0.50 and 2.50 beyond.) At one price the chassis would cost 1.27 times the sentence; in E30, 0.99 times `scratch`.

| Share of the difference, estimated | |
| --- | --- |
| Reading the library's code: all 36 agents read it whole | 50% |
| The page of use | 5% |
| A longer conversation: more thinking, more steps | 45% |

No more tests, and no sign of fighting the library.

## 6. Without the exam's error

| Whole services | `chassis` | `sentence` | `scratch` |
| --- | --- | --- | --- |
| As scored | 24 | 17 | 7 |
| Without the salon check | 25 | 17 | 8 |
| Also without the pages, which are not an error of the exam | 30 | 17 | 8 |

With that one service more, the chassis would pass the record's test (p 0.044 in place of 0.071). A result that hangs on one service, corrected after seeing it, decides nothing. Repair the check and the page before another experiment.

## 7. Not sure

- One clear rule has two sentences that a hurried reader could set against each other.
- A program searched for the slow-caller mistake; doubtful cases were read by hand.
