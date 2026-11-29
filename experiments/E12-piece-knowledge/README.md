# E12: The piece carries the knowledge

**Proposed and designed, not run.** E12 asks whether the model fills the same five functions correctly more often when the piece carries the rule next to the gap, and the delicate part already solved. The answers of E04 were read on 2026-11-29 to find what the delicate part is, and that reading changed the third arm: see [The delicate part, slot by slot](#the-delicate-part-slot-by-slot). It has three arms, one model call per run, and two local models run as separate blocks. Nothing is fixed, no control has run, and nothing runs until the owner asks for it.

| Field | Value |
| --- | --- |
| Status | `proposed` |
| Kind | confirmatory, planned |
| Dates | Not run |
| Theses | T27, defined in [`docs/theses.md`](../../docs/theses.md) |
| Research questions | RQ8 Reach |
| Scope | Planned: Next.js and Django, the five slots of [E04](../E04-slot-gauge/README.md), the checkout task, Qwen2.5-Coder 7B and a second local model |
| Tag and hash | None |
| Data | None |

Who said what:

- **The thesis is the owner's.** The owner stated it in the article of 2026-11-22 and asked the same day for its experiment to be designed and not run.
- **The design is a proposal of the assistant,** written on 2026-11-29. The owner has not confirmed the arms or a criterion.
- **The second model** was added on 2026-11-29. A reader of the article suggested a newer model of about the same size. The assistant proposed running it as a second block of this experiment and the owner answered to go on.

## 1. Verdict per thesis

None yet.

| Thesis | Claim | Primary comparison and criterion | Verdict | Reason |
| --- | --- | --- | --- | --- |
| T27 | A piece that carries its rules next to the gap and its delicate part already solved is filled correctly more often | `kit-piece` against `kit-bare` on correct runs, one call per run, read for each model. Criterion: not set | None yet | Not run. Stated by the owner on 2026-11-22 |

What would refute it, in the owner's words (article of 2026-11-22, translated): "with all of that next to it, it still fails. Then the problem would be the engine."

## 2. Design as preregistered

Not preregistered. Everything below is a proposal.

### Where the design comes from

The readings that led to T27 are in [section 4 of E04](../E04-slot-gauge/README.md#read-after-the-verdicts-recorded-on-2026-11-29). In short: the signature rule was in the prompt and none of 70 answers used it, and the discount came out right only in the stack whose default rounding happens to match the rule.

The references are in [`research/2026-11-abstractions/`](../../research/2026-11-abstractions/). Each one gives the design one thing:

| Reference | What the design takes from it |
| --- | --- |
| Poka-yoke and source inspection ([manufacturing, entry 3](../../research/2026-11-abstractions/manufacturing.md#3-poka-yoke-mistake-proofing)) | Two kinds of treatment: one that tells the worker the rule, and one that prevents the mistake. They get separate arms |
| Knowledge in the world and forcing functions ([other fields, entry 4](../../research/2026-11-abstractions/other-fields.md#4-forcing-functions-constraints-knowledge-in-the-world)) | The rule is placed where the work happens. The helper makes the right operation the easy one |
| Defaults ([other fields, entry 3](../../research/2026-11-abstractions/other-fields.md#3-defaults)) | The discount reading is a default effect. The share of answers that keep the language default is measured |
| Checklists ([other fields, entry 2](../../research/2026-11-abstractions/other-fields.md#2-checklists-in-high-risk-work)) | A list helps only when it is used. Whether the answer uses the rule is measured next to whether the run is correct |
| Rules at the point of use ([other fields, entry 8](../../research/2026-11-abstractions/other-fields.md#8-rules-at-the-point-of-use-versus-a-long-manual)) | No controlled study was found that compares a rule at the point of use with a long manual. `kit-rule` against `kit-bare` is that comparison, for a model |
| Traveler ([manufacturing, entry 9](../../research/2026-11-abstractions/manufacturing.md#9-traveler-route-card-job-router)) | The slot file is the card that travels with the piece: it holds the rule of that operation |
| Theory of constraints ([manufacturing, entry 10](../../research/2026-11-abstractions/manufacturing.md#10-theory-of-constraints)) | Get the most from the station before adding capacity. That is why the same design runs on the model of E04 first |

### Arms

Every arm installs the reference service and leaves one slot for the model, as in E04. The task text is in the prompt of every arm.

| Arm | What sits next to the gap | The delicate part |
| --- | --- | --- |
| `kit-bare` | The slot comment of E04: a pointer to the task ("Rule: task, paragraph ...") and the contract of the function. The files are the ones E04 used, unchanged | Written by the model |
| `kit-rule` | The same comment, with the pointer replaced by the task paragraphs it points to, copied word for word | Written by the model |
| `kit-piece` | The same as `kit-rule`, plus one line that names the helper where the slot has one | Solved by the piece in two ways: a frame that fixes the shape of the answer, and a helper where the default of the language goes against the rule |

Three rules keep the arms honest:

1. **`kit-rule` adds no information.** The text next to the gap is a word-for-word copy of sentences that are already in the task. Only the place changes. A unit test checks that every rule line of a slot file is a substring of `bench/task/task.md`.
2. **The helper holds no business rule.** It does a generic operation: rounding a division half to even, computing an HMAC and comparing two digests in constant time, turning an unknown JSON value into an integer or nothing. The percentage, the thresholds, the cap, the `sha256=` prefix, the signed string, the 300 seconds and the account names stay with the model. Without this rule the arm would be correct by construction, which is what discarded T8.
3. **The frame holds no rule either.** It fixes what the installed code needs from the file: its imports, its types, and the name and signature of the function. The model writes the body.

### The delicate part, slot by slot

The first draft of this design, written before the answers were read, proposed a helper for the HMAC and helpers for type checks. The reading of 2026-11-29 ([E04, "What the model wrote, slot by slot"](../E04-slot-gauge/README.md#what-the-model-wrote-slot-by-slot-read-on-2026-11-29)) does not support them, and the table below replaces them. That reading uses data that exists and calls no model.

What the reading found, for the 60 wrong runs of E04:

- **47 build and leave out a rule that the task states.** This is what `kit-rule` acts on.
- **13 do not fit the piece and the build stops them:** the caller written in place of the function, an `async` function, a package that is not installed. A rule next to the gap does not act on these. A frame does.
- **None computes a hard operation wrong.** The HMAC is right in 20 of 20 `signature` answers. The places where the default of the language goes against the rule are the rounding of `discount` and the integer check of `cart` on Next.js.

| Slot | Task text copied next to the gap | What the E04 answers show | What `kit-piece` adds to `kit-rule` | E04, correct runs (Django, Next.js) |
| --- | --- | --- | --- | --- |
| `discount` | Paragraph "New-customer discount" | 19 of 20 use the default rounding of the language. None names half-to-even | The frame, and a helper: integer division rounded half to even | 9 of 10, 0 of 10 |
| `signature` | Endpoint `POST /webhooks/payments`: the headers and processing step 1 | The HMAC is right in 20 of 20. No answer handles the `sha256=` prefix | The frame only. No helper: nothing in the operation fails | 0 of 10, 0 of 10 |
| `webhook` | The same endpoint, processing steps 4 to 6 | Django: step 4 is missing in 10 of 10. Next.js: 10 of 10 write the caller in place of the function | The frame only | 0 of 10, 0 of 10 |
| `cart` | Endpoint `POST /checkout`: the sentence about invalid carts | Next.js: 4 of 10 check neither the integer nor the repeated sku, and 2 import a package that is not installed | The frame, and a helper: is this value an integer of at least 1 | 9 of 10, 4 of 10 |
| `ledger` | The same endpoint as `webhook`, processing step 5 | Next.js: 1 of 10 makes the function `async`, 1 books the discount as a credit | The frame only | 10 of 10, 8 of 10 |

The last column pools the two arms of E04, which did not differ. It shows where a gain is possible: five of the ten pairs of stack and slot were at zero, three were at nine or ten of ten, and two were in between.

**The room for each arm.** If copying the rule repaired every run of the first kind, it would repair 47 of the 60 wrong runs, and the frame would repair the other 13. In an arm of 50 runs that started like `kit-bare` in E04 (21 correct), this puts the ceiling of `kit-rule` near 44 correct runs and the ceiling of `kit-piece` at 50. These are ceilings from one campaign, not predictions, and a difference of 30 points is well inside them.

**"Correct run" will hide part of the effect.** In E04, 16 of the 40 correct runs left out a rule and were correct anyway: the default rounding of Python matches the rule, and the installed handler rejects a repeated sku by itself. In those cells `kit-bare` is already correct, so no arm can gain correct runs there. Whether the answer writes the rule is measured apart, with the marks below.

### The rest of the design

| Item | Value |
| --- | --- |
| Stacks | Next.js and Django |
| Slots | The five of E04: `discount`, `cart`, `signature`, `webhook`, `ledger`. One slot per run |
| Task | The checkout task, unchanged |
| Call budget | One call per run, in every arm. In E04 the 120 further attempts changed no result, and [section 7 of E04](../E04-slot-gauge/README.md#7-what-changes) says the next designs use one call. With one call, the rule "calls held equal" holds by construction |
| Feedback and stop rule | None is used: the run ends after its one call. The 4 basic checks run after it and their result is recorded, as in `kit-bare` |
| Model A | Qwen2.5-Coder 7B (Q4_K_M), with the settings of E04: temperature 0.2, at most 8,192 output tokens, a seed per run and attempt |
| Model B | A second local model. Candidate: Qwen3.5 9B (Q4_K_M). See [The second model](#the-second-model) |
| Runs per cell | 5, proposed. A cell is arm by slot by stack: 30 cells and 150 runs for each model, 300 runs in all |
| Primary metric | Correct run: every test of `hidden` and of `hidden2` passes |
| Primary comparison | `kit-piece` against `kit-bare`, for each model |
| Analysis | The rule of [`docs/method.md`](../../docs/method.md#the-decision-rule): exact conditional Cochran-Mantel-Haenszel test with one stratum per stack and slot, and the Newcombe interval of the difference. One verdict for each model, each with its scope. The two models are not pooled |
| Criterion | Not set. See the note below on what 5 runs per cell can detect |
| Looks | One, after all the runs of a model |

**What 5 runs per cell can detect.** `kit-piece` against `kit-bare` is 50 runs against 50 for each model, the plan of E04. The table of [`docs/method.md`](../../docs/method.md#how-many-runs) gives it a smallest difference of 30 points. A difference of 20 points needs 10 runs per cell, which is 300 runs for each model.

**Time.** The 76 runs of E04 that ended after one call took 96 seconds on Django and 98 seconds on Next.js, on average. At that rate 150 runs take about 4 hours and 300 runs about 8 hours, with Model A. The speed of Model B is not known.

### Reported next to the verdict, with no verdict of their own

| Measure | Why |
| --- | --- |
| `kit-rule` against `kit-bare` | What moving the rule next to the gap does by itself |
| `kit-piece` against `kit-rule` | What the helper adds once the rule is next to the gap |
| Rule use | For each slot, mechanical marks that the answer writes the rule: for `signature`, that it handles the text `sha256=`; for `webhook`, that it reads the status of the order. They exist since 2026-11-29 in `bench/controls/answer-marks.mjs`, with unit tests, and were run on the E04 answers. They separate "the rule is not in the code" from "the rule is in the code and the run is wrong", and they still read a cell where the stack makes every run correct |
| Runs whose marks show every rule of the slot | In E04 it was 24 of 100, against 40 correct runs. It is the measure that the stack and the installed code cannot inflate |
| Helper use | In `kit-piece`, the share of answers that call the helper. An answer that ignores it and keeps the language default is the default effect |
| Answers that do not fit the piece | The runs that the build stops, per arm. In E04 they were 13 of 100. The frame of `kit-piece` is there to bring this to zero |
| The result on `hidden2` alone | `hidden2` was written from the task alone. The method asks for it next to every verdict |
| Hidden pass fraction, compile rate, tokens per arm | The prompt of `kit-rule` and `kit-piece` is longer, and the extra tokens are part of the cost of the treatment |
| `kit-bare` of Model A against `kit-bare` of E04 | The arm and the model are the same, so the first-attempt counts of E04 (21 of 50) should repeat. A large gap means the new instrument differs from the old one |
| `kit-bare` of Model B against `kit-bare` of Model A | A description of what the second model does without any treatment. It carries no verdict: see below |

### The second model

| Item | Value |
| --- | --- |
| Why it is here | The article says that if the treatment does not help, "the problem would be the engine". Running the same three arms on a second model shows whether the effect of the piece depends on the model |
| Candidate | Qwen3.5 9B, 4-bit, run locally. Checked on 2026-11-29 from public sources: the Qwen3.5 small series (0.8B, 2B, 4B and 9B) was released in March 2026 with open weights, there is no 7B, and 4-bit files of the 9B are listed at 6 to 6.5 GB. The file of Model A is 4.7 GB |
| Not checked | Whether it loads on the machine of E04 (8 GB of video memory, 16 GB of memory, and two campaign stops for memory in E04). Whether it does better than Model A on code: no direct comparison with Qwen2.5-Coder 7B was found. Checking either one needs a model call, which the owner has not asked for |
| Settings to fix before the run | The exact file and quantization, and whether the model's reasoning mode is on or off. The sources say it is off by default in the small models |
| What a difference between the models can mean | Nothing about one cause. Model B differs from Model A in three ways at once: it is a later generation, it is larger, and it is a general model where Model A is trained for code |

**This experiment does not test T25.** T25 is about the gauge in view and the loop: `kit-tests` against `kit-bare` with a budget of 6 calls, on a more capable model. E12 has neither `kit-tests` nor a loop. T25 is tested by running the design of E04 again with only the model changed. That run can use the frozen instrument of E04 (tag `prereg/E04`), so it must happen before the new arms change the harness hash, or from a checkout of the tag.

### What must be built first

| Item | Note |
| --- | --- |
| The slot files of `kit-rule` and `kit-piece` | Two new sets under `bench/arms/kit/`, for both stacks |
| The helpers | One small read-only file per stack, for `discount` and `cart`. Written by an author who has not seen the hidden suites |
| The frame | A way for the harness to take only the body of the function from the answer and place it in the file of the piece. Today the model writes the whole file. This is the largest change to the instrument |
| Harness support for the two arms | In `bench/src/`, with both arms covered by the selftest |
| Two unit tests | The rule lines of a slot file are substrings of the task text. No amount asserted by a hidden suite appears in the new files; the existing leak test covers `bench/arms/` |
| A new results directory | The new arms change the harness hash. The E04 directories cannot be resumed with it |

## 3. Controls and the exploratory run

None of these has run. All are required before a confirmatory run.

| Control | What it needs here |
| --- | --- |
| Reference | The reference of each slot passes 59 of 59 in the workspace of every arm, in both stacks. For `kit-piece`, a second reference that calls the helper also passes |
| Empty | The unfilled slot scores in every arm what the unfilled-slot control of E04 recorded. An installed helper must not change the floor |
| Wrong solution | The most frequent wrong answer of E04 for each slot is installed in the workspace of each arm, and the judge still fails it. This shows that `kit-piece` is not correct by construction |
| Can it fail | Yes, in three plausible ways. The model ignores the copied rule as it ignored the rule in the task, and `kit-rule` equals `kit-bare`. The model does not call the helper. Or the model writes a body that does not compile inside the frame, and the build stops as many runs as before |
| The frame is not correct by construction | The code the model wrote in each of the 13 runs of E04 that did not build is placed in the frame, where it can be, and it must still be judged wrong unless it follows the rules. A frame that turned a wrong answer into a right one would be doing the model's work |
| Denominator | The primary comparison is a difference of two proportions and is defined when an arm is at zero. Rule use and helper use are shares over all the answers of an arm |
| Leak | The text added next to the gap comes from the task. The helpers hold no amount. The leak test passes |
| Exploratory run | One run per cell for each model: 30 runs each. It is read for a floor or a ceiling in all three arms, for the compile rate of `kit-piece`, and for whether Model B loads and how long a run takes. It is not added to the confirmatory data |

## 4. Results per stack, then pooled

Not run yet.

## 5. Deviations from the preregistration

None. Nothing is preregistered.

## 6. Limits

Known before running:

- **The treatment was designed after seeing where the model failed.** The rule next to the gap, the frame and the helpers answer the failures of these five slots in E04, and the marks were written after reading the same answers. A gain here says that these failures can be repaired this way. It does not say that a piece written without knowing the failures would do the same. A slot the model has not been seen on would answer that, and the design has none.
- **Place and repetition are not separated.** In `kit-rule` the rule is in the task and again next to the gap. A gain can come from the place or from being said twice. An arm with the slot and its rule and no task text would separate them, at the cost of 50 more runs for each model.
- **The line between "delicate part" and "business rule" is a judgment.** The author of the helpers draws it, slot by slot. The wrong-solution control shows the arm is not correct by construction; it does not show the line is in the right place.
- **Three of the ten pairs have almost no room for a gain.** They were at nine or ten of ten in E04. The difference can only come from the other seven.
- **One call per run.** It says nothing about a loop. A model that repairs with feedback could reach the same result without the treatment.
- **Two small local models, one task, five slots.** The second model is not a "more capable model" in the sense of T25 until that is measured.
- **Authorship.** The helpers, the public checks and `hidden` share an author or an author of the same kind. `hidden2` is independent.
- **The probe.** An informal probe of 30 calls preceded this design ([E04, section 4](../E04-slot-gauge/README.md#read-after-the-verdicts-recorded-on-2026-11-29)). It is not evidence and it is not added to any count.

## 7. What changes

Nothing yet.

- **Registry:** T27 stays `proposed` until the owner confirms the arms and a criterion.
- **Roadmap:** the owner asked for this design before the other proposed experiments. Its place relative to [E11](../E11-gauge-replay/README.md), [E09](../E09-finding-the-piece/README.md) and [E10](../E10-lessons-from-the-gauge/README.md) is the owner's to set.
- **Next:** the owner's answers below, then the arms and the controls. The reading of the E04 answers slot by slot is done (2026-11-29).

### Open design questions

1. **The criterion.** 30 points with 5 runs per cell, as in E04, or 20 points with 10 runs per cell.
2. **Which arms.** The base is three. Two more are possible, each at 50 more runs for each model: an arm with no task text, which separates place from repetition, and an arm with the rule and the frame and no helper, which separates the frame from the helper.
3. **The primary comparison.** `kit-piece` against `kit-bare` is the thesis as the owner stated it, all the ingredients together. The steps in between are described. The alternative is to give each step its own thesis.
4. **The second model.** Qwen3.5 9B or the 4B, and its reasoning mode. Whether it loads must be checked with a model call.
5. **The frame.** Whether the model writing only the body is part of `kit-piece`, as proposed, or is left out because it changes how the harness applies an answer.
6. **New slots.** Whether to add a slot the model has not been seen on, so the treatment is not only tested where it was designed.

### What the owner must decide

- **Whether the arms are the ones above.**
- **The criterion of T27.**
- **The second model,** and whether to check that it loads.
- **Whether T25 runs first on the frozen instrument of E04,** before the new arms are built.
- **When anything runs.** Nothing runs without the owner asking.
