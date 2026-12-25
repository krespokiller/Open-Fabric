# Why the 18 order sheets failed

Written in general terms. It names no rule, test, value or route of an exam or a brief. Details are in a private file.

## How it was measured

Each sheet was copied. One fault at a time was corrected in the copy, and both exams were run again on the same sealed engine. A cause counts only if correcting it brought failed tests back. Where the norm cannot say something, a small program was put in front of the engine that lends exactly that one ability; if the tests come back, only that ability was missing.

The starting sheets gave the known failures in 17 of 18 services. In the other one (laundry 2) one failed test passed, because its result depends on the order in which the exam runs. It is counted as failed.

The 18 corrected services (with lent abilities in library and theatre) were run a second time: all whole again in both exams.

Classes: **a** the operator misread or left out something of the brief; **b** the operator misused the norm or left a default of the engine; **c** the norm cannot say it; **d** fault of the engine; **e** fault of the exam or an ambiguous brief. One more was needed: **b\*** means that the norm has no direct way, but a detour written only in the norm passes the exams. By the letter of the classes b\* is b. In practice a cheap operator will not find most of these detours, so the numbers are given both ways.

## 1 and 2. Root causes

66 causes explain all 403 failed tests (298 in the rules exams, 105 in the hazards exams). `causes.csv` has one line for each.

| Class | Causes | Failed rules tests | Failed hazards |
| --- | --- | --- | --- |
| a | 11 | 137 | 39 |
| b | 10 | 24 | 20 |
| b\* | 33 | 125 | 41 |
| c | 12 | 12 | 5 |
| d | 0 | 0 | 0 |
| e | 0 | 0 | 0 |

The numbers of tests are dominated by the six low services (335 of the 403).

**Would one try against the engine have shown it?** Of the 21 causes of class a and b:
- 6 the operator already knew and announced as a gap, wrongly: the norm has a direct way.
- 6 show with one plain call written with the words of the brief and compared with the brief.
- 9 show with one call, but only if the operator thinks of that particular case.

Trying was not enough by itself. The three operators that renamed a field say that they tried their sheet rule by rule with real calls. They used the names of their own sheet and not those of the brief, so the same mistake was in the sheet and in the try.

**Weak points of the exams** (none of them causes an original failure): a few tests of totals can pass or fail by the order of the run, because tests share data; one hazard test can fail by chance when a sheet gives very short codes.

## 3. The six low ones

In all six, one single fault pulls down nearly everything, because it sits in a call that nearly every test needs first.

| Service | Fault | Class | Announced | Tests that come back |
| --- | --- | --- | --- | --- |
| foodbank 2 | another name for fields that the brief fixes | a | no | 62 of 65 |
| foodbank 3 | the same | a | no | 61 of 65 |
| campsite 3 | another name for one field that comes in | a | no | 34 of 37 |
| theatre 1 | a name joined from two parts replaced by something else | b\* | yes | 62 of 66 |
| theatre 3 | the same | b\* | yes | 50 of 67 |
| library 2 | a call refused whole because of one parameter | b | yes | 31 of 35 |

It is the same kind in all six: the form of the interface (a name, a value or a parameter that goes over the wire), not a rule of the business. It is not the same cause: three are silent renamings, two come from the norm not being able to join text, one is a choice of the operator. Theatre 3 has a second large one: a whole report is missing and not announced (12 tests).

With only this fault corrected, five of the six have 3 or 4 failed tests left in the rules exam, like the others. Theatre 3 has 15.

## 4. If every a and b were corrected

- Counting only a and b: **0 of 18** whole. Every service has at least one cause of class b\* or c.
- With the detours (b\*) too: **12 of 18** whole in both exams: campsite, driving, laundry and foodbank, three of three each.
- The other six (library and theatre) then lack only what the norm cannot say. With those abilities lent, all **18 of 18** are whole.

| Business | The norm cannot say it (c) | Only by a detour (b\*) |
| --- | --- | --- |
| library | search for text inside a field without regard to capitals; a repeat key that belongs to the record in the path | give a parameter back; pass on what several expiries free at once |
| theatre | a repeat key that belongs to the record in the path; random codes on records that the engine makes | give a parameter back; join text; compare a record with its neighbours |
| campsite | nothing | give a parameter back |
| driving | nothing | give a parameter back; round a time up to a grid; a report by person and month |
| laundry | nothing | give a parameter back; add up equal lines; keep an old value when a list is replaced |
| foodbank | nothing | give a parameter back; add up equal lines; stock by lots with a date |

Limits of the detours: giving a parameter back works inside a table made beforehand (some years of days, 50 years of months); joined names work for a fixed set of names; the others are general but long. Giving a parameter back is the cheapest to add to the norm: it is a cause of failed tests in 13 of 18 services, and is missing without any test noticing in two more.

## 5. Did the list of gaps announce it?

A rule fails if a test that needs only that rule fails.

| Share announced | Failed rules | Failed tests, rules exam | Failed tests, both exams |
| --- | --- | --- | --- |
| Class c only | 3 of 9 (33%) | 6 of 12 (50%) | 11 of 17 (65%) |
| Class c and b\* | 73 of 79 (92%) | 130 of 137 (95%) | 176 of 183 (96%) |
| All causes | 83 of 171 (49%) | 152 of 298 (51%) | 216 of 403 (54%) |
| All causes, without the six low ones | 23 of 30 (77%) | 44 of 55 (80%) | 55 of 68 (81%) |

- The one missing ability never announced is the repeat key: 6 of 6 services with it are silent. One mentions the behaviour, but as a choice where it says that the brief is silent, and the brief is not.
- Class a is never announced (0 of 176 failed tests). The list of gaps protects against what the norm lacks, not against what the operator read wrong.
- **Gaps that were not real.** The 18 lists have 75 numbered gaps (sections of plain choices left out). 6 are proven real. 57 are not: 39 can be written with a detour, 6 can be written directly, 12 are not against the brief. The other 12 have no test and were not proven either way. This sorting was done by hand.

## 6. Hazards that failed in `order`

105 failed tests; all come back with the causes above, and every corrected service passes 28 of 28.

- **Consequences:** 99. A call that all need did not work, or the ability was missing for the rules too.
- **Defaults of the engine that the operator did not close:** 2 (no lower limit on a number, an empty text). A default that refuses would have avoided them.
- **A check left out by the operator:** 1.
- **A real weakness of the norm:** 3, all the same: codes that can be guessed, because the engine gives only a counter to records that it makes by itself. All three operators announced it.
- **Faults of the engine under concurrency, repeats or hostile input: none seen.**

## 7. The 10 hazards that failed in the services from scratch

- **8 of 10, in eight services: an impossible date** is accepted and changed in silence into another one. The language does this by itself when it reads a time, and the services check only that the result is a date.
- **2 of 10, in one service: a number out of the range of the database** gives an internal error and not a refusal.

Both are faults of the service and not of the exam: the first keeps something that the caller did not send. They are small and always the same, and the engine refuses both by itself. No failure was about concurrency, rights, money or repeats. The briefs do not say in words what to do with such input, so a lenient reader could call them hardening and not errors.

## Not proven

- That class c has no detour. The norm was read whole and none was found; that is not a proof.
- The 12 announced gaps without a test.
- The detours were judged only by the two exams, not by an independent review.
