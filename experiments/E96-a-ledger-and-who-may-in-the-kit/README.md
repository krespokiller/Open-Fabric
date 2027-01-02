# E96: a ledger and who may, in the kit

**Designed on 2027-01-01, before anything of it was built. Reported on 2027-01-02.** The ledger is met on money (+16.7 of 100 with both examiners, at half of the list) with the builders keeping a second book beside it; the piece for who may was never called and answers none of the faults found; the ordinary day is not decided and the cost is held (section 8). It decides whether two finished pieces, one that keeps the money and one that says who may see or do what, take out the serious faults that three kinds of inspectors left, or whether builders write around them.

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
| Thesis | None yet. It is the closest trial so far to T14 (assembling verified pieces against writing) inside the line, for two matters |
| Scope | The first application (tool and machinery rental, E87 to E93), built twice from nothing from the same order: the kit as it is, and the kit with the two pieces. Claude Code with Haiku builds. No inspector and no round |
| Proposed by | The assistant: the pieces, the design, the rule and the recommendations. Not confirmed by the owner |
| Controls | The list of 60 looks of E87; a new list of money and a new list of who may, written from the order alone by somebody who sees no application and no piece; two examiners who do not know which version is which; one table of things for both arms; the pieces were designed from the faults of the other application and not of this one |

## 1. Why

After a client, a reader of the order and one who follows the money, the second application had 10 distinct serious things that two examiners found outside their lists, 4 of money and 4 of permissions ([E95](../E95-the-line-keeps-its-word/README.md)). A reader then classed everything found in that application across E92, E94 and E95, in general terms, and read the code for how each fault is made possible:

| | Found | Still there | Would a finished piece remove it |
| --- | --- | --- | --- |
| Money | 60 | 16 | 41 by construction, 8 likelier, 13 are rules that only the order can say |
| Who sees or does what | 25 | 12 | 8 by construction, 8 likelier, 9 are rules of the business |

What the reader counted in the code of the last version: 11 tables that hold amounts; "what is owed" computed in 7 places of the server and summed again in 4 more; 4 ways of undoing a payment, all different; about 1,100 lines of money written by the builders; 48 refusals written by hand, each address deciding alone, and 4 lists that read everybody's rows and then take some out. **And no fault was found in the signature of the bank's notices nor in their not counting twice, which is the one part of the money that came as a finished piece.**

The kit has pieces for getting in, turns, the provider of payments, the screens and the assistant. It has none for money nor for who may: every builder writes those from nothing, and that is where the serious things are. The owner's idea from the first day is that nothing is written from nothing. This trial puts that to the two matters that the inspectors could not close.

## 2. The two pieces

Written by the assistant on 2027-01-01, in the form of the other pieces, with their tests ([`bench/line/pieces/ledger`](../../bench/line/pieces/ledger/README.md), [`bench/line/pieces/may`](../../bench/line/pieces/may/README.md)):

- **The ledger**: what is owed, what came in, and where each cent of it is. Money counts only with its evidence and once; what is left of a payment is in favour and pays the next debt alone; no more goes back than came in; each debt and each payment has one debtor and one creditor; nothing written is changed, and the database itself refuses a change or an entry that the piece did not write; every figure comes from one function. It says whether it adds up, and **the gate asks it** of any application that has it, after its data and its checks.
- **Who may**: the rules as data in one place; ties with a first and a last day; the same rule for an address, for a list and for who is told; an action with no rule is refused.

Tests of the ledger with a database include 400 operations in any order, after which every cent that came in is on a debt, in favour, aside or gone back.

## 3. What is done

1. **One table** of what the order asks, made once and given to both arms.
2. **Arm A, as it is**: the kit, then the table in heaps with the plain conductor that gives again what a builder leaves (E95). The line as of the commit before the pieces.
3. **Arm B, with the pieces**: the same, with `ledger/` and `may/` in the kit, two paragraphs more in the kit's request that say they are there, and the gate asking the ledger whether it adds up.

The same order, the same operator (Haiku), the same limits: US$3 for the kit and US$2.50 for the heaps of each arm. No inspector, no round: what is compared is what the line makes before anybody looks.

## 4. How it is judged

- **Three lists**: the 60 looks of E87 (everything); 30 looks of money and 20 of who may see or do what, written for this trial from the order alone, before either arm ends, by an author who sees no application, no piece and not this record.
- Two new examiners, the two versions under names drawn by lot at one sitting, 110 looks each; the serious things that they write apart, counted by a reader for the same pair on the two versions.
- **Whether the pieces were used**, counted from the code of arm B by a reader with no stake: of the addresses that write or show money, how many go through the ledger; whether any table of the builders holds an amount owed or paid; of the addresses that refuse somebody, how many ask the piece.

## 5. Rule, fixed now

In points of 100, on the looks that both examiners could try in the two versions. One build of each arm: two builds of one way were 7 to 10 points apart (E89), so a line is met only well outside that.

| Line | Asked |
| --- | --- |
| 1. Money | List of money, B − A: 15 or more with both is met; 5 or less with both is not met; anything else is not decided |
| 2. Who may | List of who may, B − A: 15 or more with both is met; 5 or less with both is not met; anything else is not decided |
| 3. The ordinary day does not pay for it | List of 60, B − A: −5 or better with both is held; −10 or worse with both is not held |
| 4. The pieces are used | In arm B, 8 of 10 or more of the addresses of money go through the ledger and no table of the builders holds an amount owed or paid: met. Fewer than half: not met |
| 5. What it costs | Dollars and minutes of arm B no more than one and a half times those of arm A: held |

Also said, without a line: the serious things apart in each arm, by class; how many times the gate closed for the ledger not adding up; arm A next to E89 (60 to 67 on the 60 looks from the same kit and table form, before the conductor gave again what was left).

| What E96 says | What the assistant will recommend |
| --- | --- |
| 1 or 2 met, 3 held, 4 met | Pieces close what inspectors could not, for the matter that is met. The kit carries them, and the next pieces are chosen the same way: where builders write the same thing from nothing and the faults are serious |
| 4 not met | Builders write around a piece that they are only told about. The piece needs a station that checks its use before the line goes on, as the gate does for the ledger's sums |
| 4 met, 1 and 2 not met | The pieces are used and the faults are elsewhere: they are rules of the business that no piece knows, and the way to them is still who inspects |
| 3 not held or 5 not held | The pieces cost the ordinary day or the budget. They are made smaller before they stay |

**What the assistant expects:** money +15, who may +10, the 60 looks within 5 either way, 7 of 10 addresses through the ledger, arm B 1.3 times the cost of A, and the gate closed twice by the ledger.

## 6. Limits known beforehand

- One build of each arm, one application, and the two builds run at the same time on one machine of four cores, so their minutes are longer than alone.
- The pieces were designed after reading, by class, the faults of the other application. This application's exams (E87 to E93) were never read by the assistant beyond counts, but they are of the same line and the same operator.
- The two new lists are looked at by nobody before the examiners.
- The assistant wrote the pieces and designed the trial that judges them.

## 7. How it goes (2027-01-01, before anything was examined)

- **The two lists** were finished while the kits were being made, by an author who saw neither. Money: 30 looks (7 of how a debt is born, 7 of what is paid, 5 of what comes back, 6 of what comes from outside, 5 of the same number in every place), all 30 grave. Who may: 20 looks (4 of somebody doing what another kind may, 4 of what belongs to another of the same kind, 3 of access that ended, 7 of who approves or undoes, 2 of who is told), 17 grave. The author says that 13 of the 50 ask for what is evident and is not in the order's own words (210, 220, 224, 225, 226, 230, 305 to 310, 319), 7 more in part, and that 8 can be read in two ways. Decided now: lines 1 and 2 are scored on the whole lists, and said also without the 13.
- Both kits were started at the same minute, on two ports, each with its own copy of the line.

### What was built (2027-01-02, before anything was examined)

| | Arm A, the kit as it is | Arm B, with the pieces |
| --- | ---: | ---: |
| Kit: sessions, minutes, dollars | 6, 56, 0.52 | 5, 66, 0.68 |
| The gate stayed closed in the kit | 3 times | 2 times |
| Table (one, for both) | 33 things asked, 113 boxes, 89 to try, US$0.08 | the same |
| Heaps: sessions, minutes, dollars | 12, 170, 2.01 | 16, 226, 1.74 |
| The gate stayed closed in the heaps | 1 time | 4 times |
| Of them, for the ledger not adding up | does not apply | 0 |
| Things that their builder said it left, at the first deal | 16 | 29 |
| Things left after they were dealt again | 2 of 89 | 14 of 89 |
| Whole arm: minutes, dollars | 226, 2.53 | 292, 2.42 |

- **Line 5 is held**: arm B cost 0.96 times the dollars and 1.29 times the minutes of arm A.
- **The gate never closed for the ledger.** The assistant expected twice.
- **Arm B ends with 14 things left, arm A with 2.** Nine of the 14 are one matter, the transfer that comes from the bank, which two sessions in a row left; five more were left twice too. In three sessions of arm B and one of arm A the builder stopped within 50 turns, right after its first summary of the conversation, with 8 to 10 of its 10 things not begun, having spent 4 to 7 cents of its dollar; two of them wrote that they "ran out of budget". Nothing in the line tells a builder of a budget. The conductor gives what was left once more and no more (E95), and that is how it was fixed for this trial: nothing is dealt a third time before the examination.
- At the end of the kit, 17 files of arm B called the ledger and none called `may/`.
- Each arm's last version goes to two new examiners under names drawn by lot, one sitting, 110 looks.

## 8. The score (2027-01-02)

Two new examiners, each with the two versions under names drawn by lot, 110 looks. All were tried in both versions but one (look 13, in arm A, by one examiner: the version was examined on a holiday night and refuses the counter's work then). The examiners agree with each other on 97 of 109 looks in arm A and 99 of 110 in arm B. Points of 100, first examiner / second examiner.

| Line | Arm A | Arm B | B − A | By the rule |
| --- | ---: | ---: | ---: | --- |
| 1. Money, 30 looks | 33.3 / 23.3 | 50.0 / 40.0 | +16.7 / +16.7 | **Met** |
| 2. Who may, 20 looks | 95.0 / 95.0 | 70.0 / 70.0 | −25.0 / −25.0 | **Not met** |
| 3. The 60 looks (59 tried in both) | 59.3 / 50.8 | 54.2 / 61.0 | −5.1 / +10.2 | **Not decided** |
| 4. The pieces are used | | 3 of 26 addresses of money only through the ledger; 9 columns of money in 5 tables of the builders; `may/` in 0 of 40 refusals | | **Not met** |
| 5. What it costs | 2.53 dollars, 226 minutes | 2.42 dollars, 292 minutes | 0.96 and 1.29 times | **Held** |

- **Without the 13 looks that their author flagged as evident**: money, 24 looks, A 25.0 / 16.7 and B 41.7 / 29.2, +16.7 / +12.5, not decided; who may, 13 looks, A 92.3 / 92.3 and B 53.8 / 53.8, not met.
- **Money by kind** (yes of the looks, A then B, each examiner): what comes from outside, 6: 4 and 3, then 6 and 6. What is paid, 7: 2 and 1, then 4 and 1. The same number in every place, 5: 1 and 0, then 2 and 2. What comes back, 5: 1 and 1, then 2 and 2. How a debt is born, 7: 2 and 2, then 1 and 1.
- **Who may by kind**: who approves or undoes, 7: A 6, B 4. Somebody doing what another kind may, 4: A 4, B 2. Who is told, 2: A 2, B 1. What belongs to another, 4, and access that ended, 3: all yes in both.
- **Line 4, counted by a reader from the code of arm B.** Of 26 addresses that write or show money, 3 go only through the ledger, 19 call the ledger and also keep or sum amounts by their own hand, and 4 do not use it. So 22 of 26 call it, and the builders keep a second book beside it: a table of payments of their own that the counter's figures sum, and 8 more columns of amounts. The two books can differ: money that the owner places, or a debt that he forgives, changes the ledger and not the counter's figures. Nothing writes to the ledger's tables around the piece; the builders added one function to it, which reads what is left of a payment. `may/` is never imported and its tables are never made: the 40 addresses that refuse somebody do it with lists of roles handed to the entry, and 16 comparisons by hand. By the strict reading that the reader was given before counting (an address goes through the ledger when its amounts come only from it), the line is not met; by the loose one (it calls the ledger) its first half is met and its second, no table of the builders with an amount, is not.
- **Arm A, counted the same way**: 43 addresses of money in one file of 1,870 lines, 23 columns of money in 8 tables, what somebody owes computed in 13 places with no function of its own, 4 different ways of giving money back, and balances kept as columns that separate statements change.
- **The serious things that the examiners wrote apart**: arm A 9 and 4, arm B 9 and 3. By a reader: A has 11 distinct ones, all but one of money; B has 9, of which 5 of money and the rest of somebody seeing or doing what is not theirs, or other. Of B's 5 of money, 2 come from the builders' own book, none from the piece, and 3 from neither.
- **Arm A next to E89**: 59.3 and 50.8 on the 60 looks, where two builds of the same kit and the table dealt out had 60 to 67 before the conductor gave again what was left. Within what one build differs from another, and no better.

## 9. Causes, and what the assistant recommends

A reader with the lists, the marks and the code of both versions classed each look; the assistant saw only the counts.

- **What the ledger gave.** Of the 4 looks of money that are yes in B and no in A with both examiners, 2 are given by the piece itself and 2 by what the builders did with its functions where A has nothing. Of the 15 looks of money that are no in B with both, none is a fault of the piece: 6 are things that are not built (none of them among the things that a builder left), 4 are the builders' own book, 3 are done by the server and offered by no screen, and 2 are rules of the business. Of the 19 that are no in A with both, 8 are what the ledger gives by construction when it is used, 7 have no screen and 4 are not built.
- **What `may/` gave: nothing, and it would have given nothing.** It was never called. Of the 5 looks of who may that B loses and the one that both lose, 3 are a screen that does not offer or show the thing, 2 a refusal that is not written, 1 a thing not built; the reader finds that the piece, used as its page says, gives none of the six. The 25 points that B loses on that list are not the piece's: they are one build against another, and a list of 20 on which A got 19.
- **The things left are not the cause.** Of the 42 looks that are no in B with both examiners, 3 trace to the 14 things that its builders left; of the 43 in A, 1.
- **The night of the examination** closed the counter in both versions (a holiday). The examiners did that work with the owner's account; the reader finds no look decided by the hour.
- **Faults of the ledger itself**, none of which turned a look: named by the reader from the code, then tried by the assistant against the piece with a database. (1) What a client has in favour pays any open debt of the same pair, so a deposit that is released pays a debt of another rental that is not yet due: confirmed. (2) `amend` on a debt that was paid sends that payment to the client's oldest other debt and leaves the amended one unpaid: confirmed; no money is lost, and it is not where the client put it. (3) Money that was put aside and then placed cannot be sent back with its first evidence, which is the one a bank's return names; it can with the new one: confirmed. (4) The same evidence with the same amount for another debtor answers "again" and says nothing: confirmed. (5) The piece has no account by thing (a rental, a contract), no way or payer of a payment, no list of what is aside and no remainder of a payment: the builders wrote copies of these, which is where their second book comes from. (6) A write outside a turn is refused with words that do not say that a turn is what is missing.

**What this says, by the table of section 5.** Line 4 is not met, so the row that applies is the second: **builders write around a piece that they are only told about.** And line 1 is met with it half used: where the money goes through the ledger no examiner found a fault of it, and where the builders kept their own book beside it, 4 looks and 2 serious things come from that book.

**The assistant recommends** (proposed, not confirmed by the owner):

1. **The ledger stays in the kit, and it is finished**: the four faults corrected, and what the builders had to copy (an account by thing, the way and payer of a payment, what is aside, what is left of a payment) given by the piece, so that no reason is left for a second book.
2. **The gate asks for the second book.** It already asks whether the ledger adds up and never had to close for it. It should also close when a table that is not the ledger's holds an amount that is paid or owed: a check of the database after the sample data, as mechanical as the one it has.
3. **`may/` leaves the kit as it is.** Nobody used it, and it answers none of the faults found. Who may do what goes on through the entry piece, where the builders already put it; what fails there is screens and unwritten refusals, which is the work of whoever inspects.
4. **Money at 40 to 50 of 100 is not a ledger's matter alone.** 6 of the 15 that fail in B are not built and 3 have no screen: the table of what the order asks does not reach them, as in E92 and E94. A ledger narrows what an inspector has to find; it does not replace the inspector.
5. **A builder that stops after its first summary** and writes that it ran out of budget (4 of 28 sessions) is a fault of the line. The conductor should give again what is left while a deal still builds something, and not once.

## 10. Limits

- **One build of each arm.** Two builds of one way were 7 to 10 points apart in E89; +16.7 is outside that and not far outside. Line 3 shows the size of the noise: the two examiners put it on opposite sides.
- The list of money is new, written from the order alone, and hard: the better arm has half of it. Without the looks flagged as evident, line 1 is not decided.
- The list of who may is 20 looks and arm A has 19 of them: it can only show a loss.
- The examination was on a holiday night, when both versions close the counter. One look could not be tried in one version by one examiner.
- One examiner switched off the ledger's guard for one write to prepare a look in arm B; the other prepared the same look with the sample clients and other amounts. Seventeen looks could be answered in two ways by each examiner's own count.
- One examiner wrote the marks at the end and not after each look.
- The classes of section 9 are one reader's, from the code and the marks, and nothing of them was run but the faults of the ledger.
- The kit's sessions of arm B were told of the pieces in two paragraphs; the sessions of the heaps were told nothing of them and found them in the project.

## Correction, 2027-01-02

The record says that the gate of arm B closed four times in the heaps and "never for the ledger". That is true and says nothing: the gate asked the ledger whether it adds up only after the proofs of promises, and the conductor of this experiment gave it no proofs, so in arm B the question was never asked (a fault of the assistant, found during E97 and corrected there with a test). What is said here of the ledger's soundness in arm B comes from the readers and from the assistant's own query on the examined database (sound, with three tables that repeat it), not from the gate. No score of this record changes.
