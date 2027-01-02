# E97: the ledger finished, and a gate for the second book

**Designed on 2027-01-02, before anything of it was built.** It decides whether builders stop writing around a piece when the piece gives all that their work needs and a station refuses the work done beside it, and whether the gain of E96 on money repeats on a second build.

| Field | Value |
| --- | --- |
| Status | `reported` on 2027-01-02, exploratory |
| Thesis | None yet. With E96, the nearest trial to T14 inside the line, for one matter |
| Scope | The first application (tool and machinery rental), built a third time from nothing from the same order and the same table as the two arms of E96. Claude Code with Haiku builds. No inspector and no round |
| Proposed by | The assistant: the changes, the design, the rule and the recommendations. Not confirmed by the owner |
| Controls | The three lists of E96, unchanged; two new examiners who do not know which version is which, with the three versions at one sitting; the two arms of E96 examined again beside the new one; the same table of things; the same reader's count of how the money is written |

## 1. Why

[E96](../E96-a-ledger-and-who-may-in-the-kit/README.md) put a ledger in the kit. Money went from 33 and 23 of 100 to 50 and 40, and the builders kept a second book beside the ledger: a table of payments of their own for who paid, for what and who took it, which the piece did not keep. Four looks and two serious things came from that book, and the gate, which asks the ledger whether it adds up, never closed: the ledger's sums were right and the second book was outside what it asked.

## 2. What changes, in one arm

| Change | What it is |
| --- | --- |
| The ledger is finished | It keeps who paid and how; gives the account of one thing, the list of payments by any of their facts, and what waits aside; holds a deposit until somebody says what it pays; four faults corrected (a changed debt keeps its payment; a return finds money that was placed; one evidence is of one debtor; a write outside a turn says so) |
| The gate looks for a second book | After the ledger's sums, it asks the database for any table that repeats a payment or a debt of the ledger with its amount beside it, and stays closed with the table and the columns named. On the database of arm B of E96 it names the three tables of that second book and none of its tables of prices |
| The builders are told | The kit's request and the heaps' request say that money is only in the ledger, that whoever receives the work looks for a second book, and that what the piece lacks is added to the piece and written in one line of `LACKS.md` |
| `may/` is not in the kit | Nobody called it in E96 |
| The conductor deals again while a deal builds something | At most three times, and not once as in E96 |

The four come together and are not told apart by this trial.

## 3. What is done

- **Arm C** is built from nothing: the kit, then the same table of 89 things in heaps, with the plain conductor. Limits as in E96: US$3 for the kit, US$2.50 for the heaps.
- The last versions of **arm A** (no pieces) and **arm B** (the ledger as it was, and `may/`) of E96 are started again from their code as it was left, each on an empty database with its sample data.
- Two new examiners, each with the three versions under names drawn by lot, 110 looks in each.
- A reader counts from the code of arm C what the reader of E96 counted in arm B, with the same page of instructions.

## 4. Rule, fixed now

Points of 100 on the looks that both examiners could try in the three versions. One build of each arm.

| Line | Asked |
| --- | --- |
| 1. The piece is used | In arm C, 8 of 10 or more of the addresses of money go only through the ledger, and no table of the builders holds an amount owed or paid: met. Fewer than half only through the ledger: not met |
| 2. Money gains over the ledger as it was | List of money, C − B: 10 or more with both examiners is met; 0 or less with both is not met |
| 3. The gain of a ledger repeats | List of money, C − A: 15 or more with both is met; 5 or less with both is not met. Said beside it: B − A with these examiners, which in E96 was +16.7 and +16.7 |
| 4. The ordinary day does not pay for it | List of 60, C − A: −5 or better with both is held; −10 or worse with both is not held |
| 5. What it costs | Dollars and minutes of arm C no more than one and a half times those of arm A in E96 (2.53 dollars, 226 minutes): held |
| 6. Nothing is left | 5 or fewer of the 89 things are left by their builders at the end: met. More than 14, which arm B left: not met |

Also said, without a line: how many times the gate closed for a second book and what the builder did then (took the table out, or hid it from the question); what the builders wrote in `LACKS.md`; the list of who may; the serious things apart, by class.

| What E97 says | What the assistant will recommend |
| --- | --- |
| 1 met, and 2 or 3 met | A piece with a station that refuses work beside it is the form for what is the same in every business. The next pieces are made that way, money first in every kit |
| 1 met, 2 and 3 not met | The second book was not what cost the looks. What fails in money is what is not built and what has no screen: the table and the inspectors |
| 1 not met | Telling and refusing is not enough for this operator: the addresses of money are to be written by the piece itself (the kit brings them made), and the builder only joins them to the business |
| 4 or 5 not held | The piece and its gate cost the ordinary day or the budget, and are made smaller |

**What the assistant expects:** the gate closes for a second book two or three times; 6 of 10 addresses only through the ledger; money 55 to 60 for arm C; C − B +8; the 60 looks within 5; cost 1.3 times; 6 things left.

## 5. Limits known beforehand

- One build. Two builds of one way were 7 to 10 points apart in E89, and E96's own line 3 had the examiners on opposite sides.
- Four changes at once.
- The gate's question sees a copy of a payment or of a debt. It does not see a balance kept in a column, nor a sum made in an address over the builder's own tables.
- Arms A and B are the builds of E96: the comparison with them has the chance of those two builds in it.
- The lists are those of E96. The assistant has not read them; the pieces were corrected from a reader's counts and from faults of the piece that the assistant then tried itself.

## 6. How it goes

- **2027-01-02, the kit of arm C.** 8 sessions, 91 minutes, 0.79 dollars. The gate closed five times: for what nobody would show to a client (4), for the checks on an empty database (2), never for a second book and never because the ledger did not add up. Its tables of its own have no table of payments.
- **2027-01-02, the conductor ended at the sixth heap, and a change was made to the gate while the arm was being built.** The kit's first session named `playwright` in `package.json` and its `checks/enter.mjs` imports it. Each later session begins with the dependencies of the shared folder, which does not have that package, and installs it if its builder runs `npm install`. The sixth builder did not. The gate imports `checks/enter.mjs` to look at the screens, the import failed, and the failure ended the conductor instead of closing the gate (11 sessions, 97 minutes, 1.07 dollars; 50 of 89 things dealt). The gate now closes with "Nobody can look at the screens" and what the import said, and the builder is sent to mend (commit 09bf873, with its test). The conductor was started again with the same command and folder; what was built was not built again. Arms A and B were built before this change and did not meet the fault. It is one more difference between the arms, said here before any look was answered.
- **2027-01-02, a fault of the assistant in the gate, found while the two examiners were looking and before any answer was read: the gate never asked the ledger anything in arm C.** The two questions of the ledger (whether it adds up, and whether a table of the builder repeats it) were called only after the proofs of promises, and the conductor of these arms gives the gate no proofs. The change of section 2 "the gate looks for a second book" was therefore not applied: the builders of arm C were told that the gate looks, and it did not. The same holds for "the gate asks the ledger whether it adds up" in arm B of E96. No test covered the gate without proofs. Corrected after the build, with its test; what the corrected gate says of what arm C built is in section 9. **Arm C is therefore: the finished ledger, builders told of it and of a check that did not exist, `may/` out, and the conductor that deals again.** Lines 2 to 4 are scored as written, for that arm. What a gate that does ask changes is not measured here.

## 7. What was built (written before any look was answered)

| | Arm A (E96) | Arm B (E96) | Arm C |
| --- | --- | --- | --- |
| Kit: sessions, minutes, dollars | 6, 56, 0.52 | 5, 66, 0.68 | 8, 91, 0.79 |
| Kit: times the gate closed | 3 | 2 | 5 |
| Heaps: sessions, minutes, dollars | 12, 170, 2.01 | 16, 226, 1.74 | 27, 237, 2.35 |
| Heaps: times the gate closed | 1 | 4 | 12 |
| Things left by their builders at the first deal, of 89 | 16 | 29 | 34 |
| Things left at the end, of 89 | 2 | 14 | 20 |
| Whole arm: dollars, minutes | 2.53, 226 | 2.42, 292 | 3.14, 328 |

- **The gate never closed for a second book, nor because the ledger did not add up**, in the kit or in the heaps (17 closures in all), **because it never asked** (section 6).
- **Five of the twelve closures of the heaps were "Nobody can look at the screens"**: the package that the kit's first session named in `package.json` is not in the shared folder of dependencies, and a builder that does not run `npm install` leaves a project whose way in does not load. Each cost a mending session (5 sessions, 0.18 dollars, 29 minutes). It is a fault of the line (the dependencies a project names are not installed for the next session), not of the arm's treatment, and arms A and B did not have it.
- **The conductor dealt again twice.** The first deal left 34; the second deal (4 heaps) built 13 of them; the third deal (2 heaps of 3) built 1, and the limit of 2.50 dollars was spent before its last heap of one thing.
- **Five of the 27 sessions of the heaps ended saying that a budget had run out**, after 18 to 70 turns and 3 to 9 cents, with 7 to 10 of their 10 things not built (50 things dealt to them, 43 left: 10, 7, 7, 10 and 9). The tool shows a session the dollars that are left of its ceiling. The first of them had 0.92 of 1.00 dollars left and called it "nearly exhausted"; the other four were in the later deals, with 0.21 to 0.45 dollars left of the arm's limit. In E96 two sessions of arm B's heaps said the same, and none of arm A's. No builder was told what a heap costs (10 to 25 cents).
- **`LACKS.md` was written** (38 lines). One line is something the ledger lacked and the builder added in the piece (`hand`, `holding`, `caja`, and two tables, for the cash a driver carries). The other lines are things not built or not decided, which is not what the file was asked for.

## 8. The score (2027-01-02)

Two new examiners, each with the three versions under names drawn by lot, 110 looks; all were tried in the three versions by both. The examiners agree with each other on 103 of 110 looks in arm A, 103 in arm B and 100 in arm C. Points of 100, first examiner / second examiner.

| Line | Arm A | Arm B | Arm C | Difference | By the rule |
| --- | ---: | ---: | ---: | ---: | --- |
| 1. The piece is used | | | 10 of 28 addresses of money only through the ledger; one table of the builders holds an amount paid | | **Not met** |
| 2. Money, 30 looks, C − B | | 56.7 / 50.0 | 30.0 / 36.7 | −26.7 / −13.3 | **Not met** |
| 3. Money, 30 looks, C − A | 43.3 / 40.0 | | 30.0 / 36.7 | −13.3 / −3.3 | **Not met** |
| 4. The 60 looks, C − A | 60.0 / 53.3 | 58.3 / 55.0 | 55.0 / 51.7 | −5.0 / −1.6 | **Held** |
| 5. What it costs | 2.53 dollars, 226 minutes | 2.42 dollars, 292 minutes | 3.14 dollars, 328 minutes | 1.24 and 1.45 times arm A | **Held** |
| 6. Nothing is left | 2 of 89 left | 14 | 20 | | **Not met** |

- **Said beside line 3: B − A with these examiners is +13.4 and +10.0**, not decided by the rule of E96 (15 with both), where it was +16.7 and +16.7. The ledger as it was is ahead of no pieces with four examiners out of four, by 10 to 17 points.
- **The same two builds, examined twice.** On the 30 looks of money, arm A had 10 and 7 yes in E96 and 13 and 12 now; arm B had 15 and 12, and 17 and 15 now. Four examiners put one build between 23 and 43 points, and the other between 40 and 57. On the 60 looks the four are within 5 looks of each other in each build, and on who may within one. A difference of less than 20 points on the list of money between two builds is within what examiners differ on one build.
- **Who may, 20 looks**: A 95.0 / 95.0, B 65.0 / 70.0, C 65.0 / 65.0. Arm C has no `may/` and arm B never called it: the two are the same.
- **Without the looks that their author flagged as evident**, money on 24: A 37.5 / 33.3, B 50.0 / 41.7, C 29.2 / 33.3.
- **Money by kind** (yes of the looks, each examiner; A, then B, then C). What is paid, 7: 2 and 2; 5 and 4; 1 and 3. What comes from outside, 6: 4 and 4; 6 and 6; 4 and 4. The same number in every place, 5: 2 and 1; 2 and 2; 0 and 1. What comes back, 5: 3 and 3; 3 and 2; 1 and 1. How a debt is born, 7: 2 and 2; 1 and 1; 3 and 2.
- **The 60 looks by half**: ordinary use, 30: A 14 and 12, B 12 and 11, C 11 and 9. When things go wrong, 30: A 22 and 20, B 23 and 22, C 22 and 22.
- **The serious things that the examiners wrote apart**: arm A 4 and 8, arm B 3 and 4, arm C 5 and 5.
- **What the assistant expected, and what came**: the gate closing for a second book two or three times (it never asked: section 6); 6 of 10 addresses only through the ledger (less than 4 of 10); money 55 to 60 for arm C (30.0 and 36.7); C − B +8 (−26.7 and −13.3); the 60 looks within 5 (−5.0 and −1.6); cost 1.3 times (1.24 and 1.45); 6 things left (20). Two of seven.
- **What the examiners did that the page did not ask**: the counters of arms A and C refuse work before 7:00, so the three versions were not looked at side by side and part of arm A was tried with the owner's account; in arm C both examiners had to point the key of the provider's notices by hand to be able to send one, and one set the switch of the ledger's write guard by hand, in arms B and C, to insert old debts.

## 9. Causes, and what the assistant recommends

A reader with the lists, the marks and the code of the three versions classed each look; the assistant saw only the counts and the numbers of the looks. "With both" is both examiners.

- **The second book was not what cost the looks.** Of the 18 looks of money that are no in arm C with both, none is the builders' own book and none is a fault of the piece: 10 are things that are not built (2 of them among the 20 that a builder left), 5 are rules of the business written wrong, and 3 are done by the server and offered by no screen. The question of the gate, had it been asked, would have seen none of the 18.
- **C against B on money, with both**: 2 looks are yes in C and no in B (one a rule, one B's own book), 6 are yes in B and no in C (3 rules, 2 screens, 1 thing not built and not among those left). **C against A**: 2 and 4 (2 screens; 3 rules and 1 not built). Nothing that the finished ledger gives by its own functions turned a look against the ledger as it was.
- **One thing that the ledger was finished with cost looks.** Ending a deposit is three calls (the deposit goes with its money held, what the damage costs is paid from it, the rest goes back) and nothing reminds of the third; the builders of arm C missed one. The reader puts 3 looks on it (45 and 46 of the 60, 230 of money) and part of 2 more (217, 219), and classed them as rules written wrong.
- **On the 60 looks the ledger gives and the build takes.** 8 looks are yes in C and no in A with both: 5 because A keeps an amount by its own hand and it is wrong, 2 a screen, 1 a rule. 9 are yes in A and no in C: 6 rules written wrong, 2 screens, 1 thing not built; none by the hour.
- **Who may**: of the 7 that are no in C with both, 2 are not built, 2 a refusal that is not written, 2 a screen, 1 a rule.
- **The things left are not the main cause, again.** Of the 50 looks that are no in C with both, 6 trace to the 20 things that its builders left; in B, 5 of 43 to its 14; in A, 1 of 41 to its 2.
- **The serious things apart, by the reader**: A has 9 distinct ones, all of money; B has 4, 3 of money; C has 6, 3 of money, 1 of somebody seeing or doing what is not theirs and 2 other. None of C's 3 of money comes from a second book, from the piece or from something not built: they are steps of the application itself, and one is the step of the deposit that was missed.
- **The list of money, measured on itself.** The answers of four examiners for the same build differ on 12 of the 30 looks, 13 times counting each build: 8 because the look can be read in two ways, 4 because one examiner tried further than another, 1 where one is wrong by the code. None by the hour and none by what an earlier look left. In arm C the two examiners differ on 10 of 110 looks, 4 of them looks with two readings.
- **What the examiners' hands gave arm C.** The key of the provider's notices cannot be set from any screen in arm C: both examiners set it in the database. 13 answers rest on that directly (10 yes, 3 no). The switch of the ledger's guard, set by one examiner, is behind 6 answers, 1 of them yes. Without those hands arm C has fewer yes, not more.

**How the money is written in arm C** (a reader's count with the page of E96, `data/adoption-c.json`): 28 addresses write or show money; 10 only through the ledger, 13 through the ledger and also by their own hand, 5 without it. In arm B it was 3, 19 and 4 of 26. One table of the builders repeats what was paid for a booking with its amount, and that amount sets what goes back when the booking is cancelled. Nothing writes to the ledger's tables around the piece; the builders added to the piece the cash that a driver carries (section 7), and read its tables by hand in 5 places. Of 44 refusals, 43 are the builders' own.

**What the corrected gate says, tried by the assistant after the build.** On arm C's kit it opens. On arm C's last version it closes and names that table and its two columns. **One mending session was given that report** (Haiku, 7 minutes, 0.084 dollars): the builder took the columns of the amount out of the table, wrote one function that asks the ledger for what was paid for a booking, changed the sample data and the checks, and the gate then opens. One session, one table: the builder did not hide the table from the question, and no look was examined after it.

**Faults of the finished ledger**, named by the reader from the code and then tried by the assistant against the piece with a database. None turned a look.

1. **The same evidence written with other capitals or another space is another payment**: three notices of one transfer came in as three payments. Confirmed.
2. **`place` changes who took the cash**: money that one person took at the counter and the owner then puts on the right client is, after that, the owner's cash to hand over and not that person's. Confirmed.
3. **What is held of one deposit pays the damage of another rental**: `use` takes from everything held for the pair, the oldest first. Confirmed.
4. **`thing` misses the debts that the page itself advises**: a second debt for the same thing is to be named "rental 88, week 2", and the account of "rental 88" does not have it. Confirmed.
5. Ending a deposit is three calls and nothing reminds of the last (above). Errors have no kind, so the builders answered them as a failure of the server. There is no search by evidence, and no cash handed over from one person to another, which the builders added: sound for this application and not for the piece (after `place` the cash of a trip can be handed over and counted twice; the ledger's question of whether it adds up does not look at the two new tables).
6. Not faults, by the assistant's reading: what is over of a payment goes to the oldest debt, and the answer says so; a second equal charge answers the first debt with `made: false`, as its page says.

**What this says, by the table of section 4.** Line 1 is not met, so the third row applies, with what section 6 takes from it: the refusing was never applied, so what was measured is **telling**. Telling moved the builders from 3 of 26 addresses only through the ledger to 10 of 28, and left a second book. And by the causes the second row holds too: **the second book was not what cost the looks.** The ledger finished and told of is not better than the ledger as it was, on one build each and on a list that cannot tell 20 points apart.

**The assistant recommends** (proposed, not confirmed by the owner):

1. **The ledger of E96 is the gain, and it is the only one measured: 10 to 17 points of money with four examiners out of four.** What E97 added to it is kept only where it takes work away from the builder. Ending a deposit becomes one call. The four faults above are corrected.
2. **The gate asks the ledger, as it now does** (the fault of section 6 is corrected and tested). It is cheap: one mending session took the second book out at its root for 8 cents. It is hygiene: it would have changed none of the 18 looks.
3. **No more pieces are finished to gain looks.** Four trials (E92, E94, E96, E97) put what fails in the same three places: what nobody built, what has no screen, and a rule of the business written wrong. A piece of the server touches none of the three. What is the same in every business is to come made up to its screen (the key of a provider set by the client, the return, the end of a deposit, the receipt), and what is of the business is the work of whoever inspects, or of a better operator.
4. **The list of money is corrected before it is used again**: its author, who is not the assistant, rewrites or takes out the looks that four examiners read in two ways, and a difference is called only when it is outside what the same build differs between examiners.
5. **Three faults of the line are corrected before the next build**: a session is shown the dollars left of its ceiling and stops for it (5 of 27 sessions, 43 things); what a project names in `package.json` is not installed for the next session (5 closures, 5 mends); and the conductor's gate had no test without proofs.

## 10. Limits

- **One build of arm C**, against the one build of each arm of E96. On the list of money four examiners put one build 17 to 20 points apart: line 3 is inside that with both examiners, and line 2 inside it with one and outside it with the other.
- **The gate's question was never asked while the arm was built** (section 6). What a gate that asks does to a build is known from one mending session after it, and from no examination.
- **The conductor was changed while the arm was built** (section 6), and 5 of 27 sessions stopped for a budget that they misread: arm C ended with 20 things left, against 2 and 14. The reader traces 6 of its 50 noes to them.
- Four changes at once, and `may/` out: the arms differ in more than the ledger.
- The three versions were not looked at side by side: two of them refuse the counter's work before 7:00, and the examiners tried one first. Both examiners changed a setting of arm C in its database to be able to send a provider's notice; one set the ledger's guard by hand in arms B and C.
- The classes of section 9 are one reader's, from the code and the marks; nothing of them was run but the faults of the ledger. The reader says that "rule of the business" also holds plain slips of the builders, for want of another class.
- The lists are those of E96 and the assistant has not read them.
