# E12: The freedom ladder

**Proposed and designed, not run.** E12 asks how much freedom the model should be given when it fills a slot of a verified piece. It has four arms, ordered by how much the model writes: the whole file of one function, the same with the rule next to the gap, only the body of the function, and only the values of the parameters of the business. Each arm makes one model call per run, and the first model is Qwen2.5-Coder 7B. The comparison that carries the thesis is the last rung against the first. The three arms in between say where a gain comes from. Nothing is fixed, no control has run, and nothing runs until the owner asks for it.

| Field | Value |
| --- | --- |
| Status | `proposed` |
| Kind | confirmatory, planned |
| Dates | Not run |
| Theses | T27, defined in [`docs/theses.md`](../../docs/theses.md) |
| Research questions | RQ8 Reach |
| Scope | Planned: Next.js and Django, the five slots of [E04](../E04-slot-gauge/README.md), the checkout task, Qwen2.5-Coder 7B, one call per run |
| Tag and hash | None |
| Data | None |

Who said what:

- **The thesis is the owner's.** The owner stated it in the article of 2026-11-22 and asked the same day for its experiment to be designed and not run.
- **The ladder is the owner's decision of 2026-11-29,** in the owner's words (translated from Spanish): "Rewrite E12 as a freedom ladder, first with the 7B. That answers your question about the frame: it goes in, as a rung of its own. It is 4 arms and about 5 and a half hours. The real cost is building the parameter rung, which needs new parametrized pieces."
- **The details are proposals of the assistant,** written on 2026-11-29: what each arm gives the model, the list of parameters of each slot, the controls, the secondary measures. The owner has not confirmed them, and has not set a criterion.
- **The second model is no longer part of this record.** An earlier draft ran Qwen3.5 9B as a second block. On 2026-11-29 the owner decided that the first run is the 7B, and that a second model is a later block, decided after E14 reports. E14 is the record of the engine thesis (T25) on a newer model, written in the same package.
- **The `kit-piece` arm of the earlier draft is gone.** It joined a frame and a helper in one arm. The ladder separates them: the frame is its own rung, and the helper is replaced by the parameter rung, where the piece owns those operations.

## 1. Verdict per thesis

None yet.

| Thesis | Claim | Primary comparison and criterion | Verdict | Reason |
| --- | --- | --- | --- | --- |
| T27 | A piece that carries its rules next to the gap and its delicate part already solved is filled correctly more often | `kit-params` against `kit-bare` on correct runs, one call per run. Criterion: not set, the owner sets the smallest difference that matters | None yet | Not run. Stated by the owner on 2026-11-22 |

What would refute it, in the owner's words (article of 2026-11-22, translated): "with all of that next to it, it still fails. Then the problem would be the engine."

Scope of the verdict, when there is one: Qwen2.5-Coder 7B, Next.js and Django, the five slots, the checkout task, one call per run.

## 2. Design as preregistered

Not preregistered. Everything below is a proposal of the assistant, except what the owner decided in the quote above.

### Where the design comes from

The readings that led to T27 are in [section 4 of E04](../E04-slot-gauge/README.md#read-after-the-verdicts-recorded-on-2026-11-29). In short: the signature rule was in the prompt and none of 70 answers used it, and the discount came out right only in the stack whose default rounding happens to match the rule.

The references are in [`research/2026-11-abstractions/`](../../research/2026-11-abstractions/). Each one gives the design one thing:

| Reference | What the design takes from it |
| --- | --- |
| Poka-yoke and source inspection ([manufacturing, entry 3](../../research/2026-11-abstractions/manufacturing.md#3-poka-yoke-mistake-proofing)) | Two kinds of treatment: one that tells the worker the rule, and one that prevents the mistake. The ladder goes from the first (the rule next to the gap) to the second (the frame, then the parameters) in steps |
| Knowledge in the world and forcing functions ([other fields, entry 4](../../research/2026-11-abstractions/other-fields.md#4-forcing-functions-constraints-knowledge-in-the-world)) | The rule is placed where the work happens. The frame and the parameters make the right shape the only shape |
| Defaults ([other fields, entry 3](../../research/2026-11-abstractions/other-fields.md#3-defaults)) | The discount reading is a default effect. In `kit-params` no parameter has a default, so the effect cannot act |
| Checklists ([other fields, entry 2](../../research/2026-11-abstractions/other-fields.md#2-checklists-in-high-risk-work)) | A list helps only when it is used. The names of the parameters are a list that the piece hands the model, and the record counts it as part of the treatment |
| Rules at the point of use ([other fields, entry 8](../../research/2026-11-abstractions/other-fields.md#8-rules-at-the-point-of-use-versus-a-long-manual)) | No controlled study was found that compares a rule at the point of use with a long manual. `kit-rule` against `kit-bare` is that comparison, for a model |
| Traveler ([manufacturing, entry 9](../../research/2026-11-abstractions/manufacturing.md#9-traveler-route-card-job-router)) | The slot file is the card that travels with the piece: it holds the rule of that operation |
| Theory of constraints ([manufacturing, entry 10](../../research/2026-11-abstractions/manufacturing.md#10-theory-of-constraints)) | Get the most from the station before adding capacity. That is why the first model is the one of E04 |

### The ladder

A rung is a level of freedom: what the model writes. Rung 0 is the whole service. Each rung up writes less and the piece owns more.

| Rung | What the model writes | Arm | Data today |
| --- | --- | --- | --- |
| 0 | The whole service | None. Cited, not run | 0 of 34 correct runs (E01 and E03) |
| 1 | The file of one function | `kit-bare` | 40 of 100 correct runs in E04: 21 of 50 in `kit-bare` and 19 of 50 in `kit-tests` |
| 2 | Only the body, with the rule next to it | `kit-rule`, then `kit-frame` | Not measured |
| 3 | Only the parameters of the business | `kit-params` | Not measured |

**Rung 0 is not an arm.** It is cited from [E01](../E01-pilot-full-task/README.md) and [E03](../E03-exploratory-loop-fixes/README.md): 34 full-task runs of the 7B, none correct (see [cost per correct run](../../docs/method.md#cost-per-correct-run) in `docs/method.md`). It is a different design: the model writes the whole service, with a loop and a call budget. It is never pooled with the arms of E12 and it is not compared with them by a test. It is in the table to show where the ladder starts.

**Rung 1 is two arms of E04.** The 40 of 100 pools them. The arm that E12 repeats is `kit-bare`, with 21 of 50. `kit-tests` had the gauge in view and is not part of this ladder.

**Rung 2 is two arms.** The first adds the rule next to the gap and nothing else. The second also lets the piece keep the shape of the file. They are separate arms because they act on different failures of E04 (see the next sections).

### The four arms

Every arm installs the reference service and leaves one slot for the model, as in E04. The task text is in the prompt of every arm. Every arm makes one model call per run.

| Arm | What the model is given | What the model writes | What the piece owns |
| --- | --- | --- | --- |
| `kit-bare` | The slot file of E04, unchanged. The comment points to the task ("Rule: task, paragraph ...") and states the contract of the function | The whole file of the function | The rest of the service |
| `kit-rule` | The same file, with the pointer replaced by the task paragraphs it points to, copied word for word | The whole file of the function | The rest of the service |
| `kit-frame` | The rule next to the gap, as in `kit-rule`, and a frame: the file with its types, its name and its signature, and an empty body | Only the body of the function | The shape of the file: types, name and signature |
| `kit-params` | The rule next to the gap, as in `kit-rule` (see the assumption below), and the list of parameters with the kind of value each one takes. No parameter has a default | Only the values of the parameters, read from the task | The whole function: its logic, its checks, its rounding, its comparison of digests, its imports and its shape |

One thing differs between adjacent arms, and the record states it so each step reads as one change:

| Pair | The one thing that differs | What does not change |
| --- | --- | --- |
| `kit-rule` against `kit-bare` | The place of the rule: the task paragraphs sit next to the gap, and the pointer is gone | The information (every sentence is already in the task), the shape the model writes, the model, the call |
| `kit-frame` against `kit-rule` | Who owns the shape of the file: the model writes the body and the piece keeps types, name and signature | The rule text, the place it sits, the call |
| `kit-params` against `kit-frame` | Who writes the logic: the model chooses values and the piece holds the code that uses them | The rule text, the call. The model still reads the task and still decides, now with a list of the decisions |

Rules that keep the ladder honest:

1. **`kit-rule` adds no information.** The text next to the gap is a word-for-word copy of sentences already in the task. A unit test checks that every rule line of a slot file is a substring of `bench/task/task.md`.
2. **The frame holds no rule.** It fixes what the installed code needs from the file. Its open question, the imports, is in [Open design questions](#open-design-questions).
3. **The parameters hold no value.** No default, no example, no value in any file the model reads. The reference values are the answer key. They live with the references under `bench/stacks/*/gold`, never under `bench/arms/`, which the model sees.
4. **The names of the parameters are part of the treatment.** In `kit-params` the piece hands the model a checklist of the decisions of the business. The model no longer has to find which decisions exist. That is the point of the rung, and it is also the reason the rung could be too easy. The controls of section 3 are written for that risk, and the limits say so.
5. **`kit-params` against `kit-frame` changes two things at once, and the record says so.** The model stops writing logic, and it receives the list of decisions. They cannot be separated inside this design.

**Assumption of the assistant.** In `kit-params` the task paragraphs sit next to the parameters, as in `kit-rule` and `kit-frame`. S1 does not say so. Without the text the pair `kit-params` against `kit-frame` would also change the rule text. The owner confirms or removes it.

### The parameters of `kit-params`, a proposal

**A proposal of the assistant (2026-11-29), made from `bench/task/task.md` and from the reference slot files under `bench/stacks/nextjs/gold/lib/of/` and `bench/stacks/django/gold/core/`. The owner has not confirmed any name.** The hidden suites were not read.

Rules for a parameter:

- No default value.
- Every value is readable from the task text.
- It has at least two plausible values. A number is a number. A choice is one among named options.
- A parameter whose wrong value the judge cannot see is flagged. Such a parameter would score correct whatever the model chooses, which inflates `kit-params`.

The last column says what is known about the judge without reading it. "E04" means the reading of the answers in [E04](../E04-slot-gauge/README.md#what-the-model-wrote-slot-by-slot-read-on-2026-11-29). "By argument" means it follows from the task text: for example, every test that marks an order paid must send a valid signature. "Unknown" is settled by the wrong-solution control per parameter, which runs the judge and does not read it.

| Slot | Parameter | Kind of value | Where the task says it | Does the judge see a wrong value? |
| --- | --- | --- | --- | --- |
| `discount` | `threshold_minor` | A number of minor units | "subtotal_minor is at least" in the discount paragraph | Unknown |
| `discount` | `threshold_rule` | `at_least` or `more_than` | The same words | Unknown |
| `discount` | `percent` | A number | "10% off" | Unknown |
| `discount` | `cap_minor` | A number of minor units | "never more than" | Unknown |
| `discount` | `rounding` | `half_even`, `half_up`, `half_down`, `toward_zero` or `away_from_zero` | "round-half-to-even (banker's rounding)" | Yes, E04: all 10 Next.js answers used the half-up rounding and none was correct |
| `signature` | `signature_format` | `prefixed_hex` or `plain_hex` | "X-Signature: sha256=<hex>" | Yes, E04 and by argument: no answer handled the prefix and 0 of 20 were correct |
| `signature` | `signed_string` | `timestamp_dot_body`, `timestamp_body` or `body_only` | "the string <timestamp>.<raw request body>" | Yes, by argument: a valid event must verify |
| `signature` | `algorithm` | `sha256`, `sha1` or `sha512` | "lowercase hex HMAC-SHA256" | Yes, by argument |
| `signature` | `tolerance_seconds` | A number | "more than 300 seconds away" | Unknown: it shows only if a test sends a timestamp between the two limits |
| `webhook` | `not_pending` | One action: `ignore`, `amount_mismatch`, `mark_paid` or `mark_failed` | Processing step 4 | Yes, E04: Django left out step 4 in 10 of 10 and none was correct |
| `webhook` | `compared_amount` | `total_minor` or `subtotal_minor` | Step 5, "differs from the order's total_minor" | Unknown: the two differ only when a discount applies |
| `webhook` | `amount_differs` | One action, as above | Step 5 | Unknown |
| `webhook` | `amount_matches` | One action, as above | Step 5 | Yes, by argument: a wrong value stops every order from being paid |
| `webhook` | `charge_failed` | One action, as above | Step 6 | Unknown |
| `cart` | `min_items` | A number | "`items` is missing or empty" | Yes, E04: the one wrong Django run accepted an empty list |
| `cart` | `min_qty` | A number | "a `qty` is not an integer of at least 1" | Unknown |
| `cart` | `qty_type` | `integer` or `any_number` | The same sentence | Yes, E04, likely: the usual JavaScript check accepts a fractional quantity |
| `cart` | `duplicate_sku` | `reject` or `allow` | "the same `sku` appears twice" | **No. Flagged.** The installed handler rejects a repeated sku by itself, in both stacks (E04). The judge cannot see a wrong value |
| `ledger` | `psp_receivable` | One of six pairs: `debit` or `credit` with `subtotal`, `discount` or `total` | "debit `psp_receivable` with `total_minor`" | Yes, by argument: the summary returns the debits, the credits and the sums by account |
| `ledger` | `discounts_given` | One of the same six pairs | "debit `discounts_given` with `discount_minor`" | Yes, E04: one run booked the discount as a credit |
| `ledger` | `sales` | One of the same six pairs | "credit `sales` with `subtotal_minor`" | Yes, by argument, as for `psp_receivable` |
| `ledger` | `zero_discount_line` | `skip` or `keep` | "(skip if zero)" | **Probably not. Flagged.** The only read of the ledger is `GET /ledger/summary`, which returns sums, and a line of zero changes none of them. A test that reads the database directly would see it |

That is 22 parameters: 5 in `discount`, 4 in `signature`, 5 in `webhook`, 4 in `cart` and 4 in `ledger`. Two are flagged as not seen by the judge. Nine more are "Unknown" until the control runs, and the other eleven are seen by E04 or by argument. The counts are the assistant's reading of the table, not a measurement.

Three notes on the proposal:

- **`webhook` is the closest to a table of outcomes.** Its five parameters are almost the five rows of the decision. The four action names are already in the slot comment of `kit-bare`, so they are no new checklist. The risk is that the slot is too thin to carry a result. The wrong-solution control per parameter tells.
- **The piece names the accounts of `ledger`.** The three account names are in the task, and the model chooses the side and the amount of each. The balance of the transaction is a property of the combination, so a wrong pair can unbalance it.
- **Two decisions are not parameters.** Constant-time comparison of the digests, and turning an unknown value into an integer or nothing, hold no business rule. In `kit-params` they belong to the piece and the model never sees them.

### The delicate part, slot by slot

The reading of 2026-11-29 ([E04, "What the model wrote, slot by slot"](../E04-slot-gauge/README.md#what-the-model-wrote-slot-by-slot-read-on-2026-11-29)) uses data that exists and calls no model. For the 60 wrong runs of E04:

- **47 build and leave out a rule that the task states.** This is what `kit-rule` acts on.
- **13 do not fit the piece and the build stops them:** the caller written in place of the function, an `async` function, a package that is not installed. A rule next to the gap does not act on these. A frame does.
- **None computes a hard operation wrong.** The HMAC is right in 20 of 20 `signature` answers. The places where the default of the language goes against the rule are the rounding of `discount` and the integer check of `cart` on Next.js.

| Slot | What the E04 answers show | Correct runs in E04 (Django, Next.js) |
| --- | --- | --- |
| `discount` | 19 of 20 use the default rounding of the language. None names half-to-even | 9 of 10, 0 of 10 |
| `signature` | The HMAC is right in 20 of 20. No answer handles the `sha256=` prefix | 0 of 10, 0 of 10 |
| `webhook` | Django: step 4 is missing in 10 of 10. Next.js: 10 of 10 write the caller in place of the function | 0 of 10, 0 of 10 |
| `cart` | Next.js: 4 of 10 check neither the integer nor the repeated sku, and 2 import a package that is not installed | 9 of 10, 4 of 10 |
| `ledger` | Next.js: 1 of 10 makes the function `async`, 1 books the discount as a credit | 10 of 10, 8 of 10 |

The last column pools the two arms of E04, which did not differ. Five of the ten pairs of stack and slot were at zero, three were at nine or ten of ten, and two were in between.

**The room for each rung.** If copying the rule repaired every run of the first kind, it would repair 47 of the 60 wrong runs, and the frame would repair the other 13. In an arm of 50 runs that started like `kit-bare` in E04 (21 correct), this puts the ceiling of `kit-rule` near 44 correct runs and the ceiling of `kit-frame` at 50. These are ceilings from one campaign, not predictions. `kit-params` has the same ceiling of 50, and the parameters the judge cannot see add correct runs whatever the model chooses.

**"Correct run" will hide part of the effect.** In E04, 16 of the 40 correct runs left out a rule and were correct anyway: the default rounding of Python matches the rule, and the installed handler rejects a repeated sku by itself. In those cells `kit-bare` is already correct, so no arm can gain correct runs there. Whether the answer writes the rule is measured apart, with the marks below.

### The rest of the design

| Item | Value |
| --- | --- |
| Arms | `kit-bare`, `kit-rule`, `kit-frame`, `kit-params` |
| Stacks | Next.js and Django |
| Slots | The five of E04: `discount`, `cart`, `signature`, `webhook`, `ledger`. One slot per run |
| Task | The checkout task, unchanged |
| Call budget | One call per run, in every arm. In E04 the 120 further attempts changed no result, and [section 7 of E04](../E04-slot-gauge/README.md#7-what-changes) says the next designs use one call. With one call, the rule "calls held equal" holds by construction |
| Feedback and stop rule | None is used: the run ends after its one call. The 4 basic checks run after it and their result is recorded, as in `kit-bare` |
| Model | Qwen2.5-Coder 7B (Q4_K_M), with the settings of E04: temperature 0.2, at most 8,192 output tokens, a seed per run and attempt |
| Runs per cell | 5, proposed. A cell is arm by slot by stack: 40 cells, 200 runs |
| Primary metric | Correct run: every test of `hidden` and of `hidden2` passes |
| Primary comparison | `kit-params` against `kit-bare`: 50 runs against 50, the plan of E04 |
| Analysis | The rule of [`docs/method.md`](../../docs/method.md#the-decision-rule): exact conditional Cochran-Mantel-Haenszel test with one stratum per stack and slot, and the Newcombe interval of the difference. One verdict, with its scope |
| Criterion | Not set. The owner sets the smallest difference that matters, $d^*$ |
| Looks | One, after all the runs |

**What 5 runs per cell can detect.** The table of [`docs/method.md`](../../docs/method.md#how-many-runs) gives a plan of 5 runs per cell and 100 runs for two arms a smallest difference of 30 points. With a true difference of exactly 30 points the rule says `supported` 81 to 92% of the time, and with no difference it says `refuted` 82% of the time. When the true difference is half of $d^*$ (15 points), the verdict is `undecidable` in 33 to 47% of experiments. A difference of 20 points needs 10 runs per cell, 100 runs for each of the two arms of the comparison. With four arms that is 400 runs, about 10.8 hours at the speed below.

**Time.** The 76 runs of E04 that ended after one call took 96 seconds on Django and 98 seconds on Next.js, on average. At about 97 seconds, 200 runs take about 5.4 hours, and the exploratory run of 40 runs (one per cell) about 65 minutes.

### Reported next to the verdict, with no verdict of their own

| Measure | Why |
| --- | --- |
| The trend across the four rungs | The arms are ordered by freedom. A trend test across them would say whether correct runs rise with each rung. The exact stratified trend test does not exist in `analysis/` and would have to be written and tested first. Until then the four proportions are described |
| Each adjacent pair: `kit-rule` against `kit-bare`, `kit-frame` against `kit-rule`, `kit-params` against `kit-frame` | The one thing that differs in each pair (table above). Each is 50 runs against 50, so each can detect only a large difference |
| Rule use | For each slot, mechanical marks that the answer writes the rule: for `signature`, that it handles the text `sha256=`; for `webhook`, that it reads the status of the order. They are in [`bench/controls/answer-marks.mjs`](../../bench/controls/answer-marks.mjs), with unit tests, and were run on the E04 answers. They read code. For `kit-params` there is no code to read, only values, so the marks of that arm would have to be written: one mark per parameter, "the value is the one the task states". They do not exist yet |
| Runs whose marks show every rule of the slot | In E04 it was 24 of 100, against 40 correct runs. It is the measure that the stack and the installed code cannot inflate |
| Runs that the build stops | The runs that do not fit the piece, per arm. In E04 they were 13 of 100. The frame and the parameters are there to bring this to zero. A value outside the named options also counts here |
| The result on `hidden2` alone | `hidden2` was written from the task alone. The method asks for it next to every verdict |
| Tokens per arm, hidden pass fraction, compile rate | The prompt of `kit-rule`, `kit-frame` and `kit-params` is longer, and the extra tokens are part of the cost of the treatment. `kit-params` answers are short |
| `kit-bare` against `kit-bare` of E04 | The arm and the model are the same, so the first-attempt counts of E04 (21 of 50) should repeat. A large gap means the new instrument differs from the old one |

### What must be built first

All of it changes the harness hash. The hashed folders at the time of writing are identical to the tag `prereg/E04`, so E14 can freeze with the hash of E04 only while nothing below has landed. This work therefore lands after the campaign of E14, or E14 runs from a checkout of the tag.

| Item | Note |
| --- | --- |
| The slot files of `kit-rule` | A new set under `bench/arms/kit/`, for both stacks. The pointer is replaced by the copied paragraphs |
| The frame mechanism | The harness takes only the body of the function from the answer and places it in the file of the piece. Today the model writes the whole file. This is the largest change to the instrument. The slot files of `kit-frame` follow from it |
| The parametrized pieces | One per slot and stack, ten in all, with no default value. Each must pass `validate-gold` at 61 of 61 when filled with the reference values, and fail to build, or fail the 4 basic checks, when a value is missing. The reference values live with the references under `bench/stacks/*/gold` |
| The slot files of `kit-params` | The list of parameters, each with its kind of value and its options, next to the copied paragraphs. The harness reads the values from the answer and installs them. The format of the values block (an object in TypeScript, a dict in Python) is decided when this is built |
| The harness support for the three arms | In `bench/src/`, with the three arms covered by the selftest |
| The unit tests | The rule lines of a slot file are substrings of the task text. Every parameter has at least two options and no default. The piece fails without a value. The frame takes a body and refuses a whole file. The leak test over `bench/arms/` still passes. The existing tests of `kit-bare` and `kit-tests` still pass |
| A new results directory | The new arms change the harness hash. The E04 directories cannot be resumed with it |

## 3. Controls and the exploratory run

None of these has run. All are required before a confirmatory run.

| Control | What it needs here |
| --- | --- |
| Reference | The reference of each slot passes 61 of 61 in the workspace of every arm, in both stacks. For `kit-params` the reference values, installed in the parametrized piece, pass 61 of 61 too |
| Empty | The unfilled slot scores in every arm what the unfilled-slot control of E04 recorded. A parametrized piece with no values must fail and never fall back to a value |
| Wrong solution | The most frequent wrong answer of E04 for each slot is installed in the workspace of each arm, and the judge still fails it. For `kit-params` the wrong answers of E04 that can be written as values are installed as values: the half-up rounding, the plain hex without the prefix, the order that is not pending left out of step 4, the empty cart accepted, the discount booked as a credit |
| The parameters are not correct by construction | **One wrong value per parameter, in each stack, is installed in the parametrized piece and the judge must fail it.** That is 22 parameters and 44 installs. A parameter whose wrong value the judge passes is reported by name. It does not count toward the check, it inflates `kit-params`, and the owner decides whether its slot stays (see section 7). The proposal flags two before any run and expects more |
| Plausible values | For each parameter, at least two values that a careful reader could take from the task. A parameter with one plausible value is a constant and is dropped from the list |
| The names are a checklist | The record states, in section 2 and in section 6, that the list of parameters is part of the treatment. A second check, if the owner wants it: how many of the 22 names a reader of the task alone would not have listed. The assistant makes no claim about it |
| The frame is not correct by construction | The code the model wrote in each of the 13 runs of E04 that did not build is placed in the frame, where it can be, and it must still be judged wrong unless it follows the rules. A frame that turned a wrong answer into a right one would be doing the model's work |
| Can it fail | Yes, in four plausible ways. The model ignores the copied rule as it ignored the rule in the task, and `kit-rule` equals `kit-bare`. The body does not compile inside the frame. The model chooses the language default for a parameter, such as the half-up rounding. Or the values are read wrongly from the task |
| Denominator | The primary comparison is a difference of two proportions and is defined when an arm is at zero. Rule use is a share over all the answers of an arm |
| Leak | The text added next to the gap comes from the task. The parametrized pieces and the parameter lists hold no value. The leak test over `bench/arms/` passes |
| Exploratory run | One run per cell: 40 runs. It is read for a floor or a ceiling in all four arms, for the compile rate of the frame and of the values block, and for the speed of a run. It is not added to the confirmatory data |

## 4. Results per stack, then pooled

Not run yet.

## 5. Deviations from the preregistration

None. Nothing is preregistered.

## 6. Limits

Known before running:

- **The treatment was designed after seeing where the model failed.** The rule next to the gap, the frame and the parameters answer the failures of these five slots in E04, and the marks were written after reading the same answers. A gain here says that these failures can be repaired this way. It does not say that a piece written without knowing the failures would do the same. A slot the model has not been seen on would answer that, and the design has none.
- **The names of the parameters are a checklist the piece hands the model.** `kit-params` is a rung where the model reads values, and the list of decisions is given. A gain can come from the list as much as from the piece owning the logic. This is part of the treatment and not a defect, and it is stated so no reader takes the result for something else.
- **Place and repetition are not separated.** In `kit-rule` the rule is in the task and again next to the gap. A gain can come from the place or from being said twice. An arm with the slot and its rule and no task text would separate them, at the cost of 50 more runs.
- **The line between "parameter" and "owned by the piece" is a judgment.** The assistant draws it, slot by slot. The wrong-solution control per parameter shows the rung is not correct by construction. It does not show the line is in the right place.
- **A parameter that the judge cannot see inflates `kit-params`.** The proposal has two, and the control may find more. The result on the independent suite alone and the marks of the values are reported to bound it.
- **Three of the ten pairs of stack and slot have almost no room for a gain.** They were at nine or ten of ten in E04. The difference can only come from the other seven.
- **One call per run.** It says nothing about a loop. A model that repairs with feedback could reach the same result without the treatment.
- **One small local model, one task, five slots.** The result says nothing about a frontier agent. Generality is earned in the order of [`docs/method.md`](../../docs/method.md): a second model comes after E14 reports.
- **Rung 0 is cited, not measured here.** It comes from other designs, with a loop and a budget, so the four rungs are not one scale measured by one design.
- **Authorship.** The parametrized pieces, the public checks and `hidden` share an author or an author of the same kind. `hidden2` is independent.
- **The probe.** An informal probe of 30 calls preceded this design ([E04, section 4](../E04-slot-gauge/README.md#read-after-the-verdicts-recorded-on-2026-11-29)). It is not evidence and it is not added to any count.

## 7. What changes

Nothing yet.

- **Registry:** T27 stays `proposed` until the owner confirms the arms and a criterion. Its primary comparison changes from `kit-piece` against `kit-bare` to `kit-params` against `kit-bare`. [`docs/theses.md`](../../docs/theses.md) is updated when this record is accepted.
- **Roadmap:** the owner asked for this design before the other proposed experiments, and decided on 2026-11-29 to park [E05](../E05-line-vs-workshop/README.md) to E10 and [E13](../E13-full-line/README.md) until E12, E14 and [E11](../E11-gauge-replay/README.md) report. The building of the three new arms waits for the campaign of E14.
- **Next:** the owner's answers below, then the new arms and the controls, after E14's confirmatory campaign. The second model is a block decided after E14 reports.

### Open design questions

1. **The criterion.** 30 points with 5 runs per cell, as in E04, or 20 points with 10 runs per cell (400 runs, about 10.8 hours).
2. **Whether the parameter names are acceptable as part of the treatment.** The assistant proposes that they are, labelled as a checklist. The alternative is to hide the names and give only the rule text and a value slot. That would stop being a parameter rung.
3. **Whether a slot whose parameters the judge cannot see stays.** `cart` has `duplicate_sku`, and `ledger` has `zero_discount_line`. Options: keep them and report the inflation, drop those two parameters and keep the slots, or drop the slots from the primary comparison and report them apart.
4. **The imports in the frame.** The body of a function may need an import that the file does not hold, for example the HMAC library in `signature`. If the body alone is accepted, it cannot add one. The assistant proposes that the frame supplies the standard-library imports of the reference file, and the record counts them as part of `kit-frame`.
5. **The task text in `kit-params`.** Whether the paragraphs sit next to the parameters (the assistant's assumption) or not.
6. **Marks for values.** Whether to write one mark per parameter for `kit-params`, so rule use is read in that arm too.
7. **New slots.** Whether to add a slot the model has not been seen on, so the treatment is not only tested where it was designed.

### What the owner must decide

- **The criterion of T27.**
- **The names of the parameters,** one by one or as a list, as the assistant proposed them above.
- **What happens to a slot whose parameters the judge cannot see.**
- **Whether the arms are the four above,** and whether the task text sits next to the parameters.
- **When anything runs.** Nothing runs without the owner asking, and building waits for E14.
