# E96: a ledger and who may, in the kit

**Designed on 2027-01-01, before anything of it was built.** It decides whether two finished pieces, one that keeps the money and one that says who may see or do what, take out the serious faults that three kinds of inspectors left, or whether builders write around them.

| Field | Value |
| --- | --- |
| Status | `designed`, exploratory |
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
| Things that their builder said it left, at the first deal | 17 | 27 |
| Things left after they were dealt again | 2 of 89 | 14 of 89 |
| Whole arm: minutes, dollars | 226, 2.53 | 292, 2.42 |

- **Line 5 is held**: arm B cost 0.96 times the dollars and 1.29 times the minutes of arm A.
- **The gate never closed for the ledger.** The assistant expected twice.
- **Arm B ends with 14 things left, arm A with 2.** Nine of the 14 are one matter, the transfer that comes from the bank, which two sessions in a row left; five more were left twice too. In three sessions of arm B and one of arm A the builder stopped within 50 turns, right after its first summary of the conversation, with 8 to 10 of its 10 things not begun, having spent 4 to 7 cents of its dollar; two of them wrote that they "ran out of budget". Nothing in the line tells a builder of a budget. The conductor gives what was left once more and no more (E95), and that is how it was fixed for this trial: nothing is dealt a third time before the examination.
- At the end of the kit, 17 files of arm B called the ledger and none called `may/`.
- Each arm's last version goes to two new examiners under names drawn by lot, one sitting, 110 looks.

