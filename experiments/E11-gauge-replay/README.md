# E11: Gauge coverage and replay

**Stage 1 ran on 2026-11-30 and is reported in [section 4](#4-results-per-stack-then-pooled). Stage 2 is proposed.** In stage 1 the 4 basic checks caught none of the 54 mutants, the 12 public checks caught 16 and the hidden judge caught 45. Of the 9 mutants that no gauge caught, the assistant reads 4 as rules the judge cannot see and 5 as holes in the judge. Of the 47 wrong first answers of E04 that build, the 4 basic checks reject none and the 12 public checks reject 21. Stage 1 has no thesis and no verdict.

The experiment has two stages and calls no model in either. Stage 1 measures, for each rule of the checkout task, which gauge notices when that rule is missing: the 4 basic checks, the 12 public checks or the hidden judge. Its output is a table of rule by gauge, "caught" or "let through". It has no criterion and no verdict. Stage 2 is the replay of T26: it takes the wrong answers of the [E04](../E04-slot-gauge/README.md) confirmatory campaign and asks how many of them a new, independent gauge lets through, against the 12 public checks. Stage 1 comes first because it shows where the current gauges have holes before a new gauge is written. For stage 2 nothing is fixed.

| Field | Value |
| --- | --- |
| Status | Stage 1: run and reported on 2026-11-30. Stage 2: `proposed` |
| Kind | Stage 1: control and measurement, no thesis. Stage 2: confirmatory, planned |
| Dates | The owner approved stage 1 on 2026-11-29. Stage 1 was launched on 2026-11-30, on the owner's instruction, in a terminal window of its own, and ended the same day at 16:40 UTC. The owner asked for its result to be read on 2026-11-30. Stage 2 has not run |
| Theses | T26 (stage 2 only), defined in [`docs/theses.md`](../../docs/theses.md) |
| Research questions | RQ1 Gauge |
| Scope | The five slots of E04 in Next.js and Django, the checkout task, and the answers of Qwen2.5-Coder 7B |
| Tag and hash | No tag. Stage 1 ran on the experiment hash `3b3adef503d66d977fe99c64924513771c43d94abe4a77408a22ead031fb3b60`, the one frozen for E04 and E14, printed before and after the run and unchanged |
| Data | [`data/stage1/`](data/stage1/): `rule-coverage.csv` (one row per replay, counts only), `summary.txt` (the printed tables) and `meta.json` |

Stage 2 was proposed by the assistant on 2026-11-22, at the owner's request of that day. It follows the cheap first step that the assistant proposed in [section 7 of E04](../E04-slot-gauge/README.md#7-what-changes): replay the wrong answers of the campaign against other gauges. The owner has not confirmed its design or a criterion.

Stage 1 was approved by the owner on 2026-11-29: "Convertir E11 en una prueba de cobertura por regla: quitarle a la referencia una regla por vez y ver qué calibre lo detecta. No usa modelo. Ya sabemos que los 12 checks dejan pasar el webhook sin el paso 4 y el descuento mal redondeado." In English: turn E11 into a coverage test per rule, remove one rule from the reference at a time and see which gauge detects it, with no model; the 12 checks are already known to let through the webhook without step 4 and the badly rounded discount. The owner approved the idea. The rule lists, the mutants described below and the way of counting are a proposal of the assistant of 2026-11-29 and are not confirmed.

## 1. Verdict per thesis

None yet.

| Thesis | Claim | Primary comparison and criterion | Verdict | Reason |
| --- | --- | --- | --- | --- |
| T26 | A gauge written independently from the contract of the piece lets through fewer real wrong answers than the current 12 checks, with the same model | The wrong answers of E04, replayed against `public` and against `independent`. Outcome: the share of wrong answers that pass the gauge. Criterion: not set | None yet | Not run. Proposed by the assistant on 2026-11-22 |

Stage 1 is not a thesis. It produces a table and no verdict, and nothing in it can support or refute T26. It can make T26 moot: if the table shows no rule that `public` lets through apart from rules no gauge can see, an independent gauge has little to add (section 3, "Can it fail").

Scope of the verdicts: one model for the answers (Qwen2.5-Coder 7B), two stacks, five slots of one task.

## 2. Design as preregistered

Not preregistered. This is an outline and the items marked "open" are not decided.

### Stage 1: rule coverage

No model, no criterion. It is a measurement of the gauges.

What is run, for each slot and each stack:

- **Mutants of the reference.** Each is the reference code of the slot with exactly one rule of the task removed or inverted.
- **The wrong first answers of E04.** The distinct first answers that the 7B wrote in the 100 runs and that the judge fails. They are real mutants, written by a model. The first answer decides the run, because no run changed its result after it ([E04, the loop](../E04-slot-gauge/README.md#the-loop)).

Each one is installed in its slot, the service is built and started on an empty database, and three gauges judge it:

| Gauge | What it is | Counted as "caught" when |
| --- | --- | --- |
| `basic` | The 4 basic checks (`smoke`), the only gauge of `kit-bare` | At least one of the 4 fails |
| `public` | The 12 checks of `kit-tests`: the 4 basic and the 8 public tests | At least one of the 12 fails |
| `judge` | The two hidden suites, `hidden` (21 tests) and `hidden2` (26 tests), as in E04 | At least one test of either suite fails |

A mutant that does not build or does not start is a fourth outcome, "the build stops it", and is not counted as caught by any gauge. The output of each replay is the count of passed and total checks of each suite, as in the [unfilled-slot control](../E04-slot-gauge/README.md#unfilled-slot-control). The script prints no hidden test id, name or value.

**The output is a table of rule by gauge.** One row per rule and stack, one column per gauge, each cell "caught" or "let through". A rule whose mutant passes the hidden judge is read as one of two things:

- **The judge cannot see it.** The rule is covered by installed code, so removing it from the slot changes nothing the service shows. The known case is the repeated sku of `cart`: the installed handler of both stacks compares the number of products found with the number of lines and answers `INVALID_CART` by itself, so no slot that omits the rule can fail at the judge. It is reported as its own outcome and not as a failure of any gauge.
- **A hole in the judge.** The mutant behaves differently from the reference at the service and no test fails. This one cannot be told from the first by the run alone: the assistant reads the installed code to decide, and says so in the table.

#### The proposed rules

The rules come from [`bench/task/task.md`](../../bench/task/task.md) and the reference code of each slot. The mutants are described in one line and no code is written here. Every rule has one mutant per stack, so 27 rules give 54 mutants. "Prior" is what the readings of 2026-11-29 in [E04](../E04-slot-gauge/README.md#read-after-the-verdicts-recorded-on-2026-11-29) already say. A "hole already found" is a rule where the 12 checks let wrong answers through in 5 of 5 `kit-tests` runs or in 3 runs of `cart`; the stage-1 table will say whether the mutant shows the same.

**`signature`** (task, `POST /webhooks/payments`, header rules and step 1). 7 rules.

| Id | Rule | How the mutant differs from the reference | Prior |
| --- | --- | --- | --- |
| S1 | The header is `sha256=<hex>`, with the prefix | It compares the bare hex with the header as received, so a correct header is rejected | All 20 first answers of E04 do this; the 12 checks rejected the 10 `kit-tests` ones |
| S2 | The signed string is `<timestamp>.<raw body>` | It signs the body alone, without the timestamp and the dot | 4 of the 10 Django first answers sign the timestamp after turning it into a number |
| S3 | A timestamp more than 300 seconds from now is rejected | It does not look at the timestamp | None |
| S4 | The distance is counted in both directions | It rejects only timestamps older than 300 seconds; one in the future passes | None |
| S5 | Exactly 300 seconds is accepted ("more than 300" is rejected) | It rejects at exactly 300 seconds | None |
| S6 | A non-numeric timestamp is rejected | It does not check that the timestamp is numeric. What follows depends on the language, and the replay records it | None |
| S7 | A wrong signature is rejected | It returns true when the prefix is there and the timestamp is in range, without computing the HMAC | None |

**`webhook`** (steps 4 to 6). 5 rules.

| Id | Rule | How the mutant differs from the reference | Prior |
| --- | --- | --- | --- |
| W1 | An order that is not `pending` changes nothing (step 4) | It never reads the status of the order | **Hole already found.** Django `webhook`: the 12 checks passed the answers in 5 of 5 `kit-tests` runs, and none of the 10 Django first answers reads the status |
| W2 | "Not pending" includes `failed` and `paid` | It ignores only an order that is `paid`, so an event on a `failed` order is processed | None |
| W3 | A `charge.succeeded` whose amount differs from the total is a mismatch (step 5) | It never compares the amounts | None |
| W4 | `charge.failed` marks the order failed (step 6) | It treats `charge.failed` as ignored | None |
| W5 | The amount is compared only for `charge.succeeded` | It compares the amount for `charge.failed` too, so a failed event with another amount is a mismatch | None |

On Next.js, all 10 first answers of E04 wrote the caller in place of the function and the build stops them. They are not judged by any gauge; they count in the outcome "the build stops it".

**`discount`** (new-customer discount). 6 rules.

| Id | Rule | How the mutant differs from the reference | Prior |
| --- | --- | --- | --- |
| D1 | Only a subtotal of at least 10,000,000 gets a discount | It gives the discount at any subtotal | None |
| D2 | Exactly 10,000,000 gets it ("at least") | It gives it only above 10,000,000 | None |
| D3 | 10% is rounded half to even | It rounds halves up | **Hole already found.** Next.js `discount`: all 10 first answers use `Math.round()`, and the 12 checks passed them in 5 of 5 `kit-tests` runs. On Django the 9 answers that use `round()` behave like the reference, so the Django mutant has to round up by hand |
| D4 | The result is an integer by rounding, not by cutting | It truncates | The one wrong Django run of E04 truncates |
| D5 | The discount is never more than 3,000,000 | It has no cap | None |
| D6 | Only a new customer gets the discount | It ignores the new-customer flag | None |

**`cart`** (invalid cart, `422 INVALID_CART`). 4 rules.

| Id | Rule | How the mutant differs from the reference | Prior |
| --- | --- | --- | --- |
| C1 | `items` missing or empty is invalid | It accepts an empty list | The one wrong Django run of E04 accepts an empty list |
| C2 | A `qty` that is not an integer is invalid | It accepts a fractional `qty` | The likely cause of the 4 wrong Next.js runs that build (a reading, not a measurement) |
| C3 | A `qty` below 1 is invalid | It accepts 0 and negative quantities | None |
| C4 | The same sku twice is invalid | It accepts a repeated sku | **The judge cannot see it.** The installed handler rejects such a cart in both stacks. Expected: all three gauges let it through. 8 of the 10 Django first answers omit it, and 7 of those runs are correct |

**`ledger`** (step 5, ledger entries). 5 rules.

| Id | Rule | How the mutant differs from the reference | Prior |
| --- | --- | --- | --- |
| L1 | `discounts_given` is a debit | It books the discount as a credit | The one wrong Next.js `ledger` run that builds does this |
| L2 | The discount is recorded when it is above zero | It records no discount entry | None |
| L3 | The discount entry is skipped when the discount is zero | It always adds the entry, with zero | None |
| L4 | `sales` is credited with the subtotal | It credits the total | None |
| L5 | `psp_receivable` is debited with the total | It debits the subtotal | None. With the slot unfilled, 7 of the 8 public tests still pass, so `public` sees this slot weakly |

One other Next.js `ledger` answer of E04 is an `async` function and the build stops it. It belongs to the E04 answers, not to the mutants.

Material of stage 1 besides the mutants:

| Item | Value |
| --- | --- |
| E04 wrong answers | The first answer of each of the 47 wrong runs that build, at most 47 distinct answers. By stack and slot, from `runs.csv`: Django `signature` 10, `webhook` 10, `cart` 1, `discount` 1; Next.js `signature` 10, `discount` 10, `cart` 4, `ledger` 1. The 13 runs that never build (Next.js `webhook` 10, `cart` 2, `ledger` 1) are replayed only to confirm that the build stops them. How many answers are distinct is not known until the script reads the transcripts, and identical answers of a stack and slot are replayed once and counted with their multiplicity |
| Where the answers are | In the transcripts of the E04 results directory, which git ignores. Nobody can replay them from a clone of the repository alone (open question 3) |
| Who writes the mutants | An agent that receives the task text and the reference code of the slot, and nothing else: not the hidden suites, not the public tests, not any answer of E04. The prompt it receives is kept next to the mutants |
| Where the mutants live | Open. Proposed: the data folder of this record, as files the script reads with an argument |

#### What the stage-1 table is for

- **It measures the gauge before the gauge is trusted.** [Measurement systems analysis and Gage R&R](../../research/2026-11-abstractions/manufacturing.md#7-measurement-systems-analysis-and-gage-rr) (entry 7 of the manufacturing study) says that the observed variation includes the error of the measuring instrument, and that the instrument is qualified before it is used to judge parts. Here the parts are mutants whose fault is known, because the mutant is built by removing one rule. A classic Gage R&R study measures precision, the repeatability and the reproducibility of a gauge. Stage 1 asks a different question, whether the gauge sees a known fault, and borrows only the habit of qualifying the gauge first. The determinism control (section 3) is the repeatability part.
- **It feeds E13.** [E13](../E13-full-line/README.md) puts a gauge after every station and depends on that gauge not passing a station that is wrong. The table says, rule by rule, where it would.
- **It feeds the piece of E12.** [E12](../E12-piece-knowledge/README.md) asks that a wrong value of a parameter fail the judge. The `judge` column of the table is that check for the rules of the five slots, and the rules the judge cannot see are rules for which a piece would have to carry its own check. This link is a proposal of the assistant.

#### What must be built

| Item | Note |
| --- | --- |
| One script, `bench/controls/` | Outside the experiment hash, like [`unfilled-slots.mjs`](../../bench/controls/unfilled-slots.mjs). It imports only from `bench/src/`, refuses an output folder inside a hashed folder, prints the hash before and after and exits 1 if it moved. It can be interrupted and run again with the same output, as the unfilled-slot control can |
| Unit tests, `bench/test/` | No Docker, no model. They check, for example, the parsing of the mutant list, the rule that decides "caught" and "let through", the CSV and the refusal of a hashed output folder |
| Docker | Required: every replay builds and starts the service |
| The mutants | 54 files, one per rule and stack, plus the list that links each to its rule |
| The distinct E04 answers | A reader of the transcripts, as [`answer-marks.mjs`](../../bench/controls/answer-marks.mjs) is |

#### Size and time

The estimate takes about 90 to 100 seconds per replay. In E04 the 76 runs with a single call took a mean of 96.9 seconds (range 73 to 158), of which 7.8 seconds were the model and 29.5 seconds the build ([`runs.csv`](../E04-slot-gauge/data/confirmatory/runs.csv)); most of the rest is the start and the judging. A replay has no model call, so about 89 seconds is the expected value and 90 to 100 is the safe range.

| Part | Replays, at most | Time at 90 to 100 s |
| --- | --- | --- |
| Mutants of the reference | 54 | 1.4 to 1.5 hours |
| Distinct wrong answers of E04 that build | 47 | 1.2 to 1.3 hours |
| Reference, zero rules removed, 5 slots in 2 stacks | 10 | 15 to 17 minutes |
| **Stage 1** | **111** | **2.8 to 3.1 hours** |
| Correct answers of E04 for the determinism control and stage 2 | 40 | 1.0 to 1.1 hours |
| Stage 1 with those answers | 151 | 3.8 to 4.2 hours |

These are upper bounds: identical answers are replayed once. The 13 answers that never build need only a build.

### Stage 2: replay against an independent gauge

This is the design of T26 that was proposed on 2026-11-22. It is kept, shortened. It waits for stage 1.

| Item | Value |
| --- | --- |
| Material | The answers of E04, as in stage 1: 100 first answers, from the 220 attempts. Identical answers of the same stack and slot are replayed once and counted with their multiplicity |
| Gauges compared | `basic`, `public` and `independent`: a new set of checks for each slot |
| Who writes `independent` | An agent that receives only the task text and the contract of the slot. It never sees the hidden suites, the reference code of the slot, the stage-1 table or any answer of E04 |
| Judge | The two hidden suites. A wrong answer is one that the judge fails |
| Primary metric | For each gauge, the share of wrong answers that pass it, with an interval |
| Reported next to it | For each gauge, the share of correct answers that it rejects. A gauge that rejects everything lets nothing through, so the first number is not read alone |
| Model calls | None |
| Criterion, intervals, test and strata | Open. To be fixed before the first confirmatory replay |
| Cost | Docker only. The replays of stage 1 are the same replays, with one more set of checks per answer |

What stage 2 adds to the script: the `independent` checks per slot and a guard that its author was given nothing else.

## 3. Controls and the exploratory run

None of these controls has run. All of them are required before any confirmatory run of stage 2, and the first four before the table of stage 1 is read.

| Control | What it needs here |
| --- | --- |
| Reference | The reference, with zero rules removed, passes every gauge in each of the 10 cells: 4 of 4 basic, 8 of 8 public, 21 of 21 `hidden` and 26 of 26 `hidden2` (59 of 59, as in [E04 section 3](../E04-slot-gauge/README.md#3-controls-and-the-exploratory-run)). It is repeated three times, because the Django judge once failed the reference in 5 of 13 judgements (fixed on 2026-11-18, [`docs/method.md`](../../docs/method.md#why-each-rule-exists)) |
| Empty | The unfilled slot fails as in the [unfilled-slot control of E04](../E04-slot-gauge/README.md#unfilled-slot-control): the counts of the table there, for each slot and stack. The script runs it through its own install path, so a difference points at the script and not at the gauges |
| Determinism | A replay of an E04 answer gives the gauge result and the judge result that E04 recorded for its first attempt. For `kit-tests` answers that is the 12 checks and the judge; for `kit-bare` answers E04 ran only the 4 basic checks, so only those and the judge can be compared. A mismatch means the replay is not deterministic and the table is not read |
| Mutant author | The author of the mutants never saw the hidden suites. The record keeps the prompt it was given and the list of files it was given |
| One rule per mutant | Each mutant differs from the reference in one rule. A reviewer who has not read the answers checks the 54 descriptions of section 2 against the 54 files, and each file against the reference |
| Can it fail | Stage 1: yes. A plausible outcome is that every mutant that the judge can see is caught by all three gauges, and the table is empty of holes; E04 already contradicts that for two rules. Stage 2: a plausible outcome is that `independent` lets through as many wrong answers as `public`, or that stage 1 shows `public` has no hole left for it to cover |
| Denominator | Stage 1: a rule with no mutant that builds has no cell, and is reported as "the build stops it". Stage 2: a gauge or a slot with no wrong answers has no share to report |
| Exploratory run | Not needed for stage 1, which is the exploration of the gauges. Open for stage 2 |

### What ran for stage 1 (2026-11-30)

The table above was written on 2026-11-29, before the script existed. This is what was done, control by control. The differences are listed again in [section 5](#5-deviations-from-the-preregistration).

| Control | What was done | Result |
| --- | --- | --- |
| Reference | The script replays the reference once per stack, with no slot replaced, before any mutant. Not three times, and one replay per stack in place of one per cell, because with no slot replaced the 5 cells of a stack are the same service | Passed: 4 of 4, 12 of 12, 21 of 21 and 26 of 26 in Next.js and in Django |
| Empty | Not run in this stage. The script uses the install, build, start and judge functions of [`unfilled-slots.mjs`](../../bench/controls/unfilled-slots.mjs), and that control ran for E04 | Not checked here |
| Determinism | Checked after the run, from the CSV, cell by cell and not answer by answer, because the CSV names an answer by a hash of its text and not by its run. For each stack and slot the replays, weighted by their multiplicity, were compared with the first attempt of each wrong run in the [E04 data](../E04-slot-gauge/data/confirmatory/): number of runs, builds that stop, judge result, and the gauge result of the arm of each run. The assistant ran this check after it had read the printed tables, not before | 9 of 9 cells agree. For the 36 wrong runs with one call, the pair of judge counts that E04 recorded is among the pairs of the replays of the same cell |
| Mutant author | The mutants were written on 2026-11-29 in an assistant session, with the script (commit `bab99fb`). The prompt and the list of files given to their author were not kept | Not met |
| One rule per mutant | No reviewer checked the 54 files. On 2026-11-30 the assistant compared each mutant with the reference mechanically: 6 change one line, 45 change two, 2 change three and 1 changes four. It read 7 of them in full (the Next.js S5, S6, W5, L3, C4 and D3, and the Django S6) and the changed lines of 6 more (the Next.js D1 and D5, and the Django S5, W5, L3 and C4): each matches its description | Partly met |
| Can it fail | It did not come out empty of holes: see section 4 | Met |
| Denominator | Every mutant built, so every rule has its cells | Met |

## 4. Results per stack, then pooled

### Stage 1 (2026-11-30)

Run from `bench/`, in a terminal window of its own:

```bash
node controls/rule-coverage.mjs --stacks nextjs,django --answers results/E04-slot-gauge-confirmatory --out results/E11-rule-coverage
```

91 replays in about 1 hour 43 minutes: the reference in 2 stacks, 54 mutants and the 35 distinct wrong first answers of E04, which stand for 60 runs. No model was called. It was not interrupted. Counts come first and no percentage is computed.

#### The mutants, per rule

`basic` passed 4 of 4 for every one of the 54 mutants, so its column is left out: it caught none. Next.js and Django gave the same counts for every rule except S6, which has two rows.

| Rule | Slot | `public`, passed of 12 | `hidden`, passed of 21 | `hidden2`, passed of 26 | `public` | `judge` |
| --- | --- | --- | --- | --- | --- | --- |
| S1 | signature | 10 | 16 | 16 | caught | caught |
| S2 | signature | 10 | 16 | 16 | caught | caught |
| S3 | signature | 12 | 20 | 25 | let through | caught |
| S4 | signature | 12 | 21 | 25 | let through | caught |
| S5 | signature | 12 | 21 | 26 | let through | let through |
| S6, Next.js | signature | 12 | 21 | 26 | let through | let through |
| S6, Django | signature | 12 | 21 | 25 | let through | caught |
| S7 | signature | 11 | 20 | 25 | caught | caught |
| W1 | webhook | 12 | 20 | 24 | let through | caught |
| W2 | webhook | 12 | 20 | 25 | let through | caught |
| W3 | webhook | 12 | 20 | 25 | let through | caught |
| W4 | webhook | 11 | 20 | 25 | caught | caught |
| W5 | webhook | 12 | 21 | 26 | let through | let through |
| D1 | discount | 12 | 20 | 23 | let through | caught |
| D2 | discount | 12 | 20 | 25 | let through | caught |
| D3 | discount | 12 | 20 | 24 | let through | caught |
| D4 | discount | 12 | 20 | 24 | let through | caught |
| D5 | discount | 12 | 19 | 25 | let through | caught |
| D6 | discount | 12 | 20 | 25 | let through | caught |
| C1 | cart | 12 | 20 | 25 | let through | caught |
| C2 | cart | 12 | 20 | 25 | let through | caught |
| C3 | cart | 12 | 20 | 25 | let through | caught |
| C4 | cart | 12 | 21 | 26 | let through | let through |
| L1 | ledger | 11 | 20 | 24 | caught | caught |
| L2 | ledger | 11 | 20 | 24 | caught | caught |
| L3 | ledger | 12 | 21 | 26 | let through | let through |
| L4 | ledger | 11 | 20 | 24 | caught | caught |
| L5 | ledger | 11 | 20 | 24 | caught | caught |

#### The mutants, counted

Mutants caught by each gauge, both stacks together:

| Slot | Mutants | `basic` | `public` | `judge` | `public` lets through and `judge` catches |
| --- | --- | --- | --- | --- | --- |
| signature | 14 | 0 | 6 | 11 | 5 |
| webhook | 10 | 0 | 2 | 8 | 6 |
| discount | 12 | 0 | 0 | 12 | 12 |
| cart | 8 | 0 | 0 | 6 | 6 |
| ledger | 10 | 0 | 8 | 8 | 0 |
| **All** | **54** | **0** | **16** | **45** | **29** |

- **`basic` sees no rule.** A service with any one of the 27 rules missing passes the 4 basic checks.
- **`public` sees 8 of the 27 rules,** the same 8 in both stacks: S1, S2, S7, W4, L1, L2, L4 and L5. It sees no rule of `discount` and no rule of `cart`.
- **The judge sees 22 of the 27 rules in Next.js and 23 in Django.** Every mutant that `public` catches, the judge catches too.
- **The two hidden suites are not equal.** `hidden` alone catches 42 of the 54 mutants and `hidden2` alone catches 45. S4 in both stacks and S6 in Django are caught by `hidden2` only. No mutant is caught by `hidden` only.
- **The two holes already found are confirmed.** W1 (the status of the order is never read) and D3 (halves rounded up) pass the 12 public checks in both stacks and fail the judge, as the E04 answers did.

#### The 9 mutants that no gauge caught

Five rules, four of them in both stacks. The run cannot tell a rule the judge cannot see from a hole in the judge. The classification below is a reading by the assistant of the task text, the mutant and the installed handler, made on 2026-11-30 without reading the hidden suites. It is not a measurement. The printed output in `summary.txt` lists all 9 under the heading "The judge cannot see it", which is the name the script gives to every mutant that passes all three gauges; the table below is the reading.

| Rule | Stacks | Reading | Why |
| --- | --- | --- | --- |
| C4, the same sku twice | Both | The judge cannot see it | As expected: the installed handler rejects such a cart by itself |
| L3, the discount entry with a zero discount | Both | The judge cannot see it | The service shows the ledger only through `GET /ledger/summary`, which returns four sums. An entry of zero changes none of them |
| W5, the amount compared for `charge.failed` too | Both | A hole in the judge | With the mutant, a `charge.failed` event whose amount differs from the total gets `422 AMOUNT_MISMATCH` and the order stays `pending`. The task says to mark it `failed` and answer `200`. The service behaves differently and no test fails |
| S5, exactly 300 seconds is rejected | Both | A hole in the judge, hard to close from outside | The mutant differs only when the timestamp is exactly 300 seconds from the clock of the service. A test over HTTP reads its own clock at another moment, so a test at the exact second would fail at random |
| S6, the timestamp is not checked to be numeric | Next.js only | A hole in the judge | In TypeScript a non-numeric timestamp becomes `NaN`, the range comparison is false, and the request goes on to the signature comparison. It is accepted only if it was signed over that same text. In Django the mutant raises an error on such a timestamp and one test of `hidden2` fails |

So 4 of the 9 are rules the judge cannot see (C4 and L3, in two stacks) and 5 are holes in the judge (W5 and S5 in two stacks, S6 in Next.js).

#### The wrong first answers of E04

60 wrong runs, 35 distinct first answers. Counted in runs:

| Stack | Slot | Runs | Distinct | The build stops it | `basic` rejects | `public` rejects | `judge` rejects | `public` passes and `judge` rejects |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Django | cart | 1 | 1 | 0 | 0 | 0 | 1 | 1 |
| Django | discount | 1 | 1 | 0 | 0 | 0 | 1 | 1 |
| Django | signature | 10 | 9 | 0 | 0 | 10 | 10 | 0 |
| Django | webhook | 10 | 2 | 0 | 0 | 0 | 10 | 10 |
| Next.js | cart | 6 | 3 | 2 | 0 | 0 | 4 | 4 |
| Next.js | discount | 10 | 4 | 0 | 0 | 0 | 10 | 10 |
| Next.js | ledger | 2 | 2 | 1 | 0 | 1 | 1 | 0 |
| Next.js | signature | 10 | 3 | 0 | 0 | 10 | 10 | 0 |
| Next.js | webhook | 10 | 10 | 10 | 0 | 0 | 0 | 0 |
| **All** | | **60** | **35** | **13** | **0** | **21** | **47** | **26** |

- **Of the 47 wrong answers that build, `basic` rejects none.** In `kit-bare` the only thing that stopped a wrong answer was the build, in 13 runs.
- **`public` rejects 21 of the 47:** the 20 of `signature` and 1 of `ledger`. It passes the other 26, which are 9 distinct answers in `webhook`, `discount` and `cart`.
- **No wrong answer passes every gauge,** which follows from how a wrong answer is defined: the judge fails it.
- **The answers agree with the mutants.** `public` rejects answers in `signature` and `ledger`, two of the three slots where it catches a mutant. In `webhook` the one rule it catches is W4, and the Django answers of the 7B leave out W1 ([E04, read after the verdicts](../E04-slot-gauge/README.md#read-after-the-verdicts-recorded-on-2026-11-29)).

This describes why the right decisions of E04 differed between the arms only in `signature` ([E04, section 4](../E04-slot-gauge/README.md)): it is where the 12 checks see the rule that the model left out.

### The judge after stage 1: two holes closed (2026-11-30)

Added on 2026-11-30. The sections above are not rewritten: they describe the judge as it was when stage 1 ran.

**Who decided what.** The owner said on 2026-11-30: "si mis pruebas estan mal toca afinarlas no? antes de tirar la fabrica con los brazos". After the assistant's plan for the two tests, the owner said "lets go". Closing the holes was the owner's decision. The details of the two tests were the assistant's plan.

**What was added.** `bench/suites/hidden.mjs` went from 21 to 23 tests, with the new IDs H22 and H23, in commit `916f9fa`. `hidden2.mjs` is unchanged, at 26.

- H22: a `charge.failed` event whose amount differs from the order total is not an amount mismatch. This is rule W5 (task, webhook steps 5 and 6).
- H23: a timestamp that is not a number is rejected. This is rule S6 (task, header `X-Timestamp: <unix seconds>` and step 1). S6 is a reading of the task: the task never says "reject a non-numeric timestamp" in those words. `hidden2` already asked for a weaker form of it.

**Who wrote it.** An AI agent (Claude Sonnet) wrote the two tests. It may read the hidden suites. Its prompt is kept word for word in [`data/judge-tuning/prompt-judge-tests-2026-11-30.md`](data/judge-tuning/prompt-judge-tests-2026-11-30.md). It was told not to open the mutants. The assistant did not read the two tests and checked them by their effects only. The author reported that H23 asserts the error code as well as the status, which is stricter than the other 401 checks of that suite.

**Checks.**

- `validate-gold` passed 61 of 61 once in each of Next.js, Django, Spring Boot and Laravel (4 smoke, 8 public, 23 and 26 hidden).
- The selftest on Next.js and Django exited 0.
- The unit tests passed, 175 of 175.

**Replay of the mutants.** Command: `node controls/rule-coverage.mjs --stacks nextjs,django --rules W5,S6`. Data: [`data/judge-tuning/W5-S6-rule-coverage.csv`](data/judge-tuning/W5-S6-rule-coverage.csv). The reference passed 23 of 23 and 26 of 26 in both stacks.

| Stack | Rule | `hidden`, passed of 23 | `hidden2`, passed of 26 | Result |
| --- | --- | --- | --- | --- |
| Next.js | W5 | 22 | 26 | Caught, by `hidden` |
| Django | W5 | 22 | 26 | Caught, by `hidden` |
| Next.js | S6 | 22 | 26 | Caught, by `hidden` |
| Django | S6 | 22 | 25 | Caught by both. `hidden2` already caught it before |

**What the judge sees now.** By these mutants, the judge fails 24 of the 27 rules in each stack. It was 22 in Next.js and 23 in Django. The other 50 mutants were not replayed against the new judge. A test that is added cannot make a caught mutant pass, so their result stands by argument, not by a new run.

**What the judge still does not see.** Three rules, as in "The 9 mutants that no gauge caught":

- S5, a timestamp at exactly 300 seconds. A test from outside would fail at random.
- C4, the repeated sku. The installed handler rejects it.
- L3, the ledger entry of a zero discount. It is not visible through the summary.

**The experiment hash.** Before the change, for E04, E14 and E11 stage 1: `3b3adef503d66d977fe99c64924513771c43d94abe4a77408a22ead031fb3b60`. After: `573a6ad79a99a0809706c76500dff5040d39f1710d919e81e196ecfc64f9089a`.

**E04 and E14 are not edited.** Their reports keep the judge they ran with. How many of their correct runs fail the tuned judge is not counted yet. A replay with no model is planned.

### Corrections

None.

## 5. Deviations from the preregistration

Nothing is preregistered. Stage 1 departed from the outline of sections 2 and 3 in these points:

- **The table was read before the determinism control was checked.** The script prints the tables at the end of the run, and the assistant read them on 2026-11-30 when the owner asked. The determinism check was made afterwards, from the CSV, and it passed. No criterion depended on the order, because stage 1 has none.
- **The reference ran once per stack,** not three times, and not once per cell.
- **The empty control did not run** in this stage.
- **The prompt of the mutant author was not kept,** and no reviewer who had not read the answers checked the 54 files. The assistant's mechanical comparison of 2026-11-30 stands in its place and is weaker.
- **91 replays, not 111.** The outline counted 10 reference replays and up to 47 answers that build. The run had 2 reference replays and 35 distinct answers, 13 of which the build stops.
- **The correct answers of E04 were not replayed.** The outline listed them as optional, for the determinism control and for stage 2.
- **The first answers were read from the transcripts of the E04 results directory,** which is not in the repository. The count of 60 wrong runs and their cells agree with the published `runs.csv`.
- **2026-11-30, the judge tuning (added).** `validate-gold` and the selftest ran once each. While the output of `validate-gold` was filtered, a filter on the word "summary" let the name of one test of `hidden2` (no value) reach the assistant's context.

## 6. Limits

Found in the run of stage 1:

- **Whether a gauge catches a rule was measured with one mutant.** "The judge sees 22 of 27 rules" means it fails these 22 mutants. Another way of leaving out the same rule can pass.
- **The classification of the 9 uncaught mutants is a reading,** by the assistant, whose session of 2026-11-29 also wrote the mutants. Nobody else checked it and no targeted test was run.
- **The judge of E04 and E14 does not see three behaviours** the task asks for: the amount of a `charge.failed` event must not be compared (W5), a timestamp at exactly 300 seconds is accepted (S5) and, in Next.js, a non-numeric timestamp is rejected even when it is signed (S6). A run that those campaigns counted as correct can carry one of these faults. How many do is not counted here.
- **2026-11-30 (added).** Since that date W5 and S6 are tested by `hidden` (H22 and H23), and S5 is not. The count of the runs of E04 and E14 that are affected is still not made.
- **The two stacks gave the same counts for 26 of the 27 rules.** The mutants of the two stacks were written together, from the same one-line descriptions, so this is not two independent measurements.

Known before running:

- **A mutant is one guess.** An AI agent writes each mutant, and it is one way in which a rule can be missing. A gauge that catches it may miss another way of omitting the same rule, and the reverse. The wrong answers of E04 add 47 mutants that a model wrote, and they cover only the faults the 7B wrote.
- **One task, five slots.** The 27 rules are those of one checkout service. They are not a sample of the rules of software.
- **The hidden judge is a gauge too.** Stage 1 counts the judge as the reference for what a gauge should catch only because the E04 verdicts did. It shows its holes only where another gauge or a reading contradicts it. A rule that all three gauges let through and the assistant does not read as equivalent is a hole in the judge, and the table cannot tell it from a mutant that is not really one.
- **The rule list is the assistant's.** It was derived from the task text and the reference code on 2026-11-29. A rule missing from the list is not measured.
- **Rules that only the reference code shows are not listed.** The Django reference rejects a boolean `qty`; the task says only "an integer".
- **One arm was shaped by `public`.** In `kit-tests` the model wrote with the public tests in view, so its answers (stage 2) were shaped by that gauge. This can favour `public` or hide its blind spots, and the effect is not measured here.
- **One 7B model.** A stronger model writes other wrong answers.
- **The author of `independent` is an AI agent.** Its checks carry the blind spots of that agent.
- **The answers are not a sample of future wrong answers.** Identical answers count with their multiplicity, so a few frequent mistakes can dominate a share. The replay says nothing about faults the 7B did not write.
- **The E04 answers are not in the repository.** The transcripts stay outside git, so stage 1 on the answers cannot be reproduced from a clone alone.

## 7. What changes

What each verdict would justify is in [`docs/decisions.md`](../../docs/decisions.md).

### After stage 1 (2026-11-30)

No thesis changes status and no gate is touched. What follows is proposed by the assistant and not confirmed by the owner.

- **Registry:** T26 stays `proposed` until the owner confirms a criterion. Stage 1 has no thesis.
- **T26 is not moot.** Stage 1 could have shown that `public` has no hole left to cover. It shows 29 mutants that `public` passes and the judge fails, in 14 of the 27 rules or 15 in Django, and 26 real wrong answers of E04 that `public` passes. An independent gauge has room in `discount`, `cart` and `webhook`, and none in `ledger`.
- **For E12:** a wrong value of a parameter must fail the judge. The judge sees every rule of `discount`, 3 of the 4 of `cart`, 4 of the 5 of `webhook` and of `ledger`, and 4 of the 7 of `signature` in Next.js or 5 in Django. A parameter that stands for C4, L3, W5, S5 or S6 cannot be judged with the suites as they are. This is input for the open question of E12 about a slot whose parameters the judge cannot see.
- **For the reading of E04 and E14:** the gauge of `kit-bare` rejected no wrong answer that builds. The comparison of those campaigns was between the 12 checks and, in effect, the build alone. Their verdicts do not change.
- **The judge has holes** (W5, S5, S6 in Next.js). Closing them would change `bench/suites/`, the experiment hash and the judge of two reported campaigns. Whether to do it, and when, is the owner's decision. The assistant's proposal is to leave the suites as they are while E12 is compared with E04 and E14, and to record the holes as a limit.
- **Roadmap:** stage 1 is done. Stage 2 comes after E12, as the order of 2026-11-29 says.
- **Next for E11:** the criterion of T26, then the `independent` gauge.
- **2026-11-30 (added).** The owner decided to tune the judge first. The assistant's earlier proposal, in the bullet about the holes above, to leave the suites as they were is withdrawn. E12 and any run of the full task wait for the tuned instrument. Next is the coverage of the rules of the task outside the five slots, then the replay of the first answers of E04 and E14 against the tuned judge. The first step was started on 2026-11-30: `bench/controls/mutants/service-rules.json` holds 104 rules and 207 mutants over Next.js and Django, written by an AI agent that did not read the hidden suites (its prompt is in `data/judge-tuning/prompt-service-mutants-2026-11-30.md`), and `rule-coverage.mjs` gained `--catalog service` and `--check`. The catalog passed `--check` with 0 problems. The run was launched at 18:59 UTC in a terminal window of its own. Nothing is reported from it.

### Open design questions

1. **The rule list.** Which of the 27 rules stay, and whether a rule only the reference code shows (the boolean `qty`) enters.
2. **The unit of count in stage 1.** One cell per rule, stack and gauge, or one count per mutant.
3. **Where the E04 wrong answers are kept.** Copy the distinct ones into the data folder of this record, after a scan for local paths, so that the replay can be checked from a clone. They hold model code and no hidden value.
4. **Where the mutants live,** and whether their prompt and the agent that wrote them are recorded.
5. **How a mutant that all three gauges let through is classified.** The proposal is a reading of the installed code by the assistant, written in the table; the alternative is a targeted test by someone who has not read the hidden suites.
6. **`hidden` and `hidden2` as one gauge or two.** Proposed: one gauge in the main table and the two counts next to it.
7. **The criterion for T26, the unit of count and the strata** (stage 2). What difference between the share of `public` and the share of `independent` counts, and how it is tested.
8. **Whether `basic` is a comparison or only a floor.** `basic` is what `kit-bare` used to decide.
9. **How it relates to T12 and T18.** T12 counts runs that pass what they can see and fail the judge. T18 compares gauges during a run. T26 measures gauges on answers that already exist, and stage 1 on mutants.

### What the owner must decide

- **Whether the rule list and the way of counting are right,** and whether stage 1 may start once its controls pass.
- **Whether the mutants may be written by an AI agent,** given the limit above.
- **Whether the E04 answers may be copied into the repository.**
- **The criterion of T26,** and whether stage 2 waits for stage 1, as proposed.
- **The order** relative to [E09](../E09-finding-the-piece/README.md) and [E10](../E10-lessons-from-the-gauge/README.md).
