# E14: The engine

**Reported. The confirmatory campaign of 100 runs finished on 2026-11-30: T25 is `refuted` for this model.** With Qwen3.5 9B the gauge in view did not raise the correct runs: 37 of 50 with the public tests in view against 37 of 50 without, a difference of 0.0 points with an upper limit of +17.7, below d\* = 30. The loop changed the judge result in 5 of 15 runs that tried again; in `signature` it used 47 attempts with the gauge in view and repaired nothing. What the tests did change is what is known at the end of a run: 6 silent defects with the gauge in view against 13 without. E14 is the design of [E04](../E04-slot-gauge/README.md) on the frozen instrument of E04, with one change: a newer local model, Qwen3.5 9B in 4 bits, in place of Qwen2.5-Coder 7B. Between the two campaigns the correct runs went from 40 of 100 to 74 of 100; that difference is described and not tested. Preregistered on 2026-11-29 with the tag `prereg/E14`; the owner confirmed the criteria that day (section 2). The text further down that is labelled "proposed" is kept as it was written before that.

| Field | Value |
| --- | --- |
| Status | `reported` |
| Kind | confirmatory |
| Dates | Load check, exploratory campaign and preregistration on 2026-11-29. The confirmatory campaign ran from 2026-11-29 23:31 UTC to 2026-11-30 11:12 UTC, in three launches |
| Theses | T25, defined in [`docs/theses.md`](../../docs/theses.md) |
| Research questions | RQ6 Model scale |
| Scope | Next.js and Django; Qwen3.5 9B in 4 bits (`hf.co/bartowski/Qwen_Qwen3.5-9B-GGUF:Q4_K_M`) on a local GPU, with reasoning on; five slots of the checkout task. Every verdict holds for this scope only |
| Tag and hash | Tag `prereg/E14`. Harness hash `3b3adef503d66d977fe99c64924513771c43d94abe4a77408a22ead031fb3b60`, the one that E04 records |
| Data | Confirmatory campaign: [`data/confirmatory/`](data/confirmatory/) (`runs.csv`, `attempts.csv`, the harness report, the two analysis outputs, `describe.md` and `answer-marks.csv`). Exploratory campaign: [`data/exploratory/`](data/exploratory/) |

The owner's words, in Spanish: "Correr T25 con Qwen 3.5 sobre E04 congelado, de noche: 100 repeticiones, unas 4 horas si rinde como el 7B. Es el dato nuevo más barato y le responde al lector. [...] Antes hay que probar que el modelo carga en tu máquina." In English: run T25 with Qwen 3.5 on the frozen E04, overnight, 100 runs, about 4 hours if it performs like the 7B; it is the cheapest new data and it answers the reader; first, prove that the model loads on this machine. A reader of the article suggested a newer model of about the same size.

## 1. Verdict per thesis

**T25 is `refuted` for this model (2026-11-30).** The numbers are under "Verdict (2026-11-30)" below. **The criteria of this section were proposed by the assistant on 2026-11-29 and confirmed by the owner the same day (section 2).**

What the registry says about T25: the claim is "With a more capable model, the gauge in view raises correct runs and the loop repairs wrong answers". The owner's test is "the same experiment, changing only the model", and the thesis falls if "with the large model the same thing happens" (translated from the article of 2026-11-22; see [the note on T25, T27 and T28](../../docs/theses.md#the-three-theses-of-2026-11-22)). The row names two things, and [`docs/method.md`](../../docs/method.md) asks for one primary comparison per thesis. The proposal below takes the first as primary and the second as secondary, without a verdict.

| Thesis | Claim | Proposed primary comparison and criterion | Verdict |
| --- | --- | --- | --- |
| T25 | With a more capable model, the gauge in view raises correct runs | `kit-tests` (treatment) against `kit-bare` (control), on correct runs: every test of `hidden` and `hidden2` passes. The same test, strata, alpha and d\* as T11 in E04: exact conditional Cochran-Mantel-Haenszel test stratified by stack and slot, one-sided alpha 0.025. `supported` needs the test to pass and a positive observed difference in every stack. `refuted` when the Newcombe upper limit of the difference is below d\*. d\* = 30 percentage points. `undecidable` otherwise, and by the floor and ceiling rule of the method. **Proposed, not confirmed** | `refuted` on 2026-11-30 |
| T25, second part | The loop repairs wrong answers | Secondary, with an interval and no verdict: among the runs with more than one attempt, the share whose judge result changes after the first attempt, with its 95% Wilson interval (the one-sided bound of the method when the count is zero). In E04 it was 0 of 24 runs | No verdict |

### Verdict (2026-11-30)

| Thesis | Result | Verdict |
| --- | --- | --- |
| T25 | `kit-tests` 37 of 50 correct runs, `kit-bare` 37 of 50. Difference 0.0 points, Newcombe interval -17.7 to +17.7 (z_R = 2.05). Exact stratified test, one-sided p = 0.6348. Not positive in every stack: Django -4.0, Next.js +4.0 | `refuted`: the upper limit of the difference, +17.7 points, is below d\* = 30 |
| T25, second part | The judge result changed after the first attempt in 5 of 15 runs with more than one attempt, 33.3% (Wilson 15.2% to 58.3%). `kit-tests`: 3 of 12, 25.0% (Wilson 8.9% to 53.2%). `kit-bare`: 2 of 3. Every change is from wrong to correct and every one is in `cart` on Next.js | No verdict, as preregistered |

**What it means.** A gain of 30 points from seeing the public tests is excluded for this model, on these two stacks and five slots. It is "the same thing happens" in the owner's sense, for the first half of the thesis. The second half is not the same as in E04: the loop repaired 5 runs, where the 7B repaired 0 of 24. All 5 are one kind of repair in one cell, and the slot where the loop worked hardest, `signature`, got none.

**What the verdicts would mean.** (Written before the run.) In E04 the same primary comparison gave 19 of 50 correct runs with the gauge in view against 21 of 50 without, a difference of -4.0 points with an upper limit of +15.5, and the verdict was `refuted`. In E14, `refuted` would mean that a gain of 30 points is excluded for this model: "the same thing happens" in the owner's sense. `supported` would mean a positive difference with a gain of 30 points not excluded. It would not mean the gain reaches 30 points. `undecidable` would say the data cannot tell, with its cause.

**Why these choices, as proposals:**

- **Same comparison and same d\* as E04.** The test is "the same experiment, changing only the model", so the comparison, the strata and the threshold stay the ones of T11. At 5 runs per cell the plan table of [`analysis/README.md`](../../analysis/README.md) gives, for d\* = 30 points, `supported` 81% to 92% of the time at a true difference of 30 points and `refuted` 82% of the time at no difference. At a true difference of exactly 30 points the rule calls `refuted` at most 2.5% of the time.
- **The loop is secondary.** The share has no decision rule in the method and E04 had no criterion for it. It carries an interval and no verdict. With 24 runs that tried again in E04 the interval is wide, and a new model may have fewer or more retried runs.

**Reported next to the verdict, with no verdict of their own** (proposed):

- **T22, "the decision is right".** `--outcome decision-right`, same test, strata and d\* as in E04. E04 gave 37 of 50 against 27 of 50, all of it from `signature`. T22 stays `supported` for the 7B whatever E14 shows.
- **The first-attempt comparison at equal calls** (the rule "calls held equal" of the method): `kit-tests` against `kit-bare`, every run scored at its first attempt.
- **The answer marks** of [`bench/controls/answer-marks.mjs`](../../bench/controls/answer-marks.mjs) on the first answer of each run, next to those of E04. In E04, 24 of 100 runs show every rule of their slot.
- **The result on `hidden2` alone**, the independent suite, as the method asks next to the verdict.
- **The four classes of runs per arm** (delivered correct, known failure, silent defect, false rejection), the detection per run, the agreement inside a cell, and the tokens of the first attempt and of all attempts, as `node analysis/describe.mjs` prints them.

**Error rates.** The primary comparison uses a one-sided alpha of 0.025, as E04 did. T22 would be read with no verdict here, so no second alpha is spent.

## 2. Design as preregistered

### Preregistered on 2026-11-29

The tag `prereg/E14` marks the commit that holds this record. A change after the tag means a new experiment number. Where this block and the proposals further down disagree, this block is what is frozen.

| Frozen item | Value |
| --- | --- |
| Tag | `prereg/E14` |
| Harness hash | `3b3adef503d66d977fe99c64924513771c43d94abe4a77408a22ead031fb3b60`, the one of E04. The exploratory campaign of this record wrote the same hash in its `meta.json` |
| Model | Qwen3.5 9B, 4-bit: `hf.co/bartowski/Qwen_Qwen3.5-9B-GGUF:Q4_K_M` (9.20B parameters, `MOSTLY_Q4_K_M`, 5.74 GiB), served by Docker Model Runner with llama.cpp |
| Runner configuration | Context of 32,768 tokens, set with `docker model configure --context-size 32768`. The default of the runner for this model is 262,144, and with it the model does not load on this machine. Nothing else is configured: the reasoning mode of the model is left as the runner starts it, which is on |
| Harness settings | Temperature 0.2, at most 8,192 output tokens, call budget 6, Docker runtime, a seed per run and attempt. The same as E04 |
| Arms, slots, stacks, runs | `kit-bare` and `kit-tests`; `discount`, `cart`, `signature`, `webhook`, `ledger`; Next.js and Django; 5 runs per cell, 100 runs |
| Looks | One, after the 100 runs. A campaign that stops early is resumed with the same command and directory; nothing is analysed before the 100 runs exist |
| Results directory | `bench/results/E14-engine-confirmatory`, used only for this campaign |
| Launch command, from `bench/` | `node controls/campaign.mjs --free-gb 2 --poll-seconds 20 --log results/E14-engine-confirmatory.launcher.log -- node src/cli.mjs run --model "hf.co/bartowski/Qwen_Qwen3.5-9B-GGUF:Q4_K_M" --base-url http://localhost:12434/engines/v1 --stacks nextjs,django --arms kit-bare,kit-tests --slots discount,cart,signature,webhook,ledger --runs 5 --budget 6 --out results/E14-engine-confirmatory` |
| Analysis | The two commands of [the analysis section](#the-analysis-commands), run once on the 100 runs |

**The criteria are confirmed.** On 2026-11-29 the assistant asked the owner, in Spanish, whether he confirmed for T25 the criterion of E04: with tests against without tests on correct runs, 30 points, 5 runs per cell, one look. The owner answered "dale, intentemos no matar todos los tokens de esta semana" (go ahead, and let us try not to spend all the tokens of this week). The assistant records that answer as the owner's confirmation of:

- **The primary comparison of T25:** `kit-tests` against `kit-bare` on correct runs, with the test, strata, alpha and d\* = 30 points of T11 in E04, as section 1 states it.
- **The plan:** 5 runs per cell in one look, 100 runs.
- **The loop as a secondary measure,** with an interval and no verdict.

**The reasoning mode was fixed by a rule written before the exploratory data.** The load check showed that this model reasons before it answers, and that the reasoning counts against the output cap. Before the exploratory campaign ended, the assistant proposed this rule and the owner answered "dale": reasoning stays on, as the runner starts the model; it is turned off only if, in more than 2 of the 20 exploratory runs, the model spends its output on reasoning and gives no answer; and if both arms are near the ceiling (`kit-bare` correct in 9 of 10 runs or more), the confirmatory campaign does not run. The exploratory campaign gave 2 answers with no content out of 29, in at most 2 runs, and `kit-bare` correct in 7 of 10. So reasoning is on, and the campaign runs.

**Reasoning is a fourth difference from E04.** The model of E04 does not reason before it answers. E14 changes the generation, the size, the specialization and the reasoning at once, and a difference from E04 is not attributed to any one of them.

**Operation.** The launcher is `bench/controls/campaign.mjs`. In the exploratory campaign it ran with a threshold of 5.5 GB of free memory and acted on 119 of 233 polls: releasing the idle pages of the model server did not raise free memory with this model, which stayed between 2.4 and 2.9 GB. For the confirmatory campaign the threshold is 2 GB, so that the cache of the Docker virtual machine is dropped only when memory is really short. This changes how the machine is watched, not what the model receives or what the judge scores. The audit of runs that end without a build and the rule for runs recorded by an orphaned process are the ones of E04, section 5.

**Not preregistered yet: this is the proposed design.** The design is E04's, item by item, and the only change is the model. The tag `prereg/E14` would mark the commit that holds this record after the owner confirms it. A change after the tag means a new experiment number.

### The instrument is the frozen one of E04

On 2026-11-29 the hashed folders at HEAD were identical to the tag `prereg/E04`: `git diff prereg/E04 HEAD -- bench/task bench/arms bench/suites bench/src bench/stacks` printed nothing. The harness hash is a hash of the files of those folders, so it is the one E04 records, `3b3adef503d66d977fe99c64924513771c43d94abe4a77408a22ead031fb3b60`. This holds **as long as the campaign runs before any new arm lands**: the arms of [E12](../E12-piece-knowledge/README.md) change `bench/arms/`, `bench/src/` and the stacks, and with them the hash. The same `git diff` command must print nothing again before the exploratory campaign, before the tag and before the confirmatory campaign, and the hash in `meta.json` of each results directory must read the one above. If it does not, the campaign runs from a checkout of the tag `prereg/E04`, or E14 gets a new hash and is recorded as such. The launcher and the analysis do not change the hash: `bench/controls/` and `analysis/` are outside the hashed folders ([`docs/architecture.md`](../../docs/architecture.md#what-the-harness-hash-freezes)).

### What stays as in E04

| Item | Value |
| --- | --- |
| Arms | `kit-bare` and `kit-tests`, unchanged. `kit-bare` gets the task and the contract of the slot, the build and the 4 basic checks, and stops when the 4 pass or the budget ends. `kit-tests` gets the same plus the 8 public tests and their results, and stops when the 12 checks pass or the budget ends. The arms stop at different points on purpose: the gauge loop is part of the treatment |
| Stacks | Next.js and Django |
| Slots | `discount`, `cart`, `signature`, `webhook`, `ledger`. One slot per run, every other slot holds the reference code. Idempotency and stock reservation stay installed, because they live in SQL |
| Runs per cell | 5, in one look: 20 cells, 100 runs |
| Call budget | 6 |
| Looks | One, after the 100 runs. A campaign that stops early is resumed with the same command and directory; nothing is analysed before the 100 runs exist |
| Settings | Temperature 0.2, at most 8,192 output tokens, call budget 6, Docker runtime, context 32,768 as in [E01](../E01-pilot-full-task/README.md). The harness writes the settings it knows to `meta.json` and refuses to resume with other values. The server configuration of the context size is outside what the harness compares, so the record states it |
| Installed code | Read-only, and left out of the prompt |
| Primary metric | Correct run: every test of `hidden` and of `hidden2` passes |
| Secondary metrics | Calls and tokens per arm; runs that pass every visible check and fail a hidden test; the first-attempt comparison at equal calls |
| Judge | `hidden` and `hidden2`, judging every attempt that builds and starts, as in E04. The model never sees that result |

### The model (the one change)

| Item | Value |
| --- | --- |
| Candidate | Qwen3.5 9B, 4-bit, run locally. Proposed by the assistant on 2026-11-29. The owner has not confirmed the model |
| Checked on 2026-11-29 from public sources | The Qwen3.5 small series (0.8B, 2B, 4B and 9B) was released in March 2026 with open weights. There is no 7B in it. 4-bit files of the 9B are listed at 6 to 6.5 GB. The file of the model of E04 is 4.7 GB. The same sources say the reasoning mode is off by default in the small models (see [The second model](../E12-piece-knowledge/README.md#the-second-model) in E12) |
| Not checked | Whether it loads on this machine (8 GB of video memory, 16 GB of memory, and two campaign stops for memory in E04). Whether it does better than Qwen2.5-Coder 7B on code: no direct comparison was found. Checking either one needs a model call, which is the load check below |
| To be fixed after the load check, and written in this record before the tag | The exact file and quantization (name and source). The context size (E04 used 32,768). The reasoning mode, on or off. Temperature and output cap if they must differ from E04, and why. The base URL of the model server |

**A reading by the assistant, not a measurement.** A 6 to 6.5 GB file with a context of 32,768 may not fit in 8 GB of video memory. Whatever does not fit is placed in system memory, and that raises the memory used and lowers the speed. The 7B held about 6 GB of system memory in E04. The load check measures this.

### The launch command

Proposed. From `bench/`. The model name is a placeholder until the load check fixes it. The server address is E04's and is also to be confirmed.

```
node src/cli.mjs run --model "<model to be fixed after the load check>" --base-url http://localhost:12434/engines/v1 --stacks nextjs,django --arms kit-bare,kit-tests --slots discount,cart,signature,webhook,ledger --runs 5 --budget 6 --out results/E14-engine-confirmatory
```

The exploratory campaign uses the same command with `--runs 1` and `--out results/E14-engine-exploratory`. Each results directory is used for one campaign only. Git ignores both; the data is copied next to this record when the campaign ends.

### The analysis commands

From the repository root, after the 100 runs and the audit of section 2 below. `<runs.csv>` and `<attempts.csv>` are the files of `bench/results/E14-engine-confirmatory/` (or their copies in `data/confirmatory/`). Both commands are E04's. They take no model argument: the model name is fixed only in the launch command above, and the record states it before the tag.

| Analysis | Command |
| --- | --- |
| T25, primary | `node analysis/cli.mjs analyze <runs.csv> --treatment kit-tests --control kit-bare --d-star 30 --looks 5 --z-r 2.05 --stacks nextjs,django --slots discount,cart,signature,webhook,ledger --attempts <attempts.csv>` |
| T22, no verdict | The same command with `--outcome decision-right` |
| Descriptive tables | `node analysis/describe.mjs <runs.csv> --attempts <attempts.csv>`, and `node controls/answer-marks.mjs --results results/E14-engine-confirmatory --csv <file>` from `bench/` |

### Operation: the lessons of E04 as requirements

E04 stopped twice for memory and set five runs aside ([E04, section 5](../E04-slot-gauge/README.md#5-deviations-from-the-preregistration)). The launcher and the memory watchdog of E04 were kept outside the repository and are not available. **They must be built first** (see below). The campaign needs:

1. **A watchdog.** When free memory falls under 5.5 GB, it asks Windows to release the idle pages of the model server (`EmptyWorkingSet`), and drops the Docker file cache if that is not enough. In E04, free memory went from 3.2 GB to 7.5 GB with the 7B, and generation stayed at 50 tokens per second before and 49 after. **That held because the weights were in video memory.** If part of the 9B sits in system memory, those pages are not idle. The load check measures speed before and after a release.
2. **A launcher that stops the campaign process if it loses its parent.** In E04 the session's memory guard killed the launcher and the campaign process went on without Docker, recording runs that never built. The guard acted with about a quarter of the memory free, and its threshold is not published.
3. **The audit of runs that end without a build.** After the campaign, `bench/controls/rebuild-audit.mjs` builds and starts the final workspace of each such run again. If it builds, the failure was the machine's: the run is set aside, kept, and run again. The rule looks only at whether the final workspace builds, never at the result of the run.
4. **The rule for runs recorded by an orphaned process.** A run is set aside and run again when it was in progress at the guard's kill, or started after it and before the process was stopped. These runs are recognised without looking at their result: their build time is under 2 s per call, which means Docker never ran. The harness seeds every call from the run number and the attempt number, so the repeated run uses the same seeds.
5. **A resume with the same command and directory** after any stop.

Any stop, set-aside run or change of this list goes to section 5 with its date. The owner was away during the stops of E04; who decides to resume after a stop is part of the open questions.

### What must be built first

| Item | Note |
| --- | --- |
| A launcher with the memory watchdog, kept in the repository outside the hashed folders | For example under `bench/controls/`. It covers requirements 1, 2 and 5 above. It is the only build E14 needs. It is not written yet |
| A written load check | Not a script: the steps and the numbers to record in section 3 |

No new arm, no change to `bench/task`, `bench/arms`, `bench/suites`, `bench/src` or `bench/stacks`.

### Time

E04's 100 runs took about 3.65 hours of run time in total (mean 2.2 minutes per run). The owner's estimate of "about 4 hours" assumes the new model is as fast as the 7B, which generated about 50 tokens per second. **The speed of the 9B is unknown until the load check.** The exploratory campaign gives the minutes per run that the plan is read with.

## 3. Controls and the exploratory run

**Not run yet.** None of this has run.

| Control | Result |
| --- | --- |
| Reference | E04's. The reference passes 59 of 59 in Next.js and in Django, repeated three times in a row on 2026-11-18. It is not repeated for E14 if the hash of the instrument is E04's. `validate-gold` (Docker, no model) is repeated once on the day of the campaign, as a proposal |
| Empty | E04's unfilled-slot control, repeated on the frozen instrument on 2026-11-21 (see [E04, section 3](../E04-slot-gauge/README.md#unfilled-slot-control)). Same instrument, same floor. It is cited, not run again |
| Wrong solution, can it fail, denominator | E04's: no slot is correct by construction (every unfilled slot fails tests in both hidden suites), and the primary metric is defined when an arm is at zero. Cited. Neither arm sits at the floor or the ceiling with the 7B, which says nothing about the 9B: see the exploratory run |
| Load check, new | Does the model load with the context of E04? How much memory does the model server hold (video and system)? How many tokens per second does it generate? Is the answer format one the harness can read? It needs one model call and is run before the exploratory campaign. The numbers go in this section |
| Exploratory run | See below |

### The load check

**Result (2026-11-29).** With the default context of the runner, 262,144 tokens, the model did not load: "not enough GPU memory to load the model". With a context of 32,768 it loaded: 7,718 of 8,192 MiB of video memory in use with the model loaded, and free memory of the machine fell from 8.77 GB to 3.99 GB. Generation ran at 46 to 49 tokens per second, against about 50 for the model of E04. The answers carry a separate reasoning text before the content. In the first call, limited to 300 output tokens, the reasoning used all of them and the content was empty.

Proposed steps, to be run by the owner's instruction, with the model call that this record does not run:

1. Pull the exact file and write its name and source.
2. Configure the context of 32,768 and load it. Note whether it loads and the memory held in video and in system.
3. Make one real answer to a slot prompt and note the tokens per second and the answer. Check that the answer fits what the harness extracts (a reasoning block before the code, if the mode is on, could defeat the extraction; the instrument cannot be changed).
4. With the watchdog of requirement 1, release memory once and note the speed again.

If the model does not load with that context, the options are in section 7.

### The exploratory campaign

**Result (2026-11-29).** 20 runs, 1 per cell, reasoning on, results directory `results/E14-engine-exploratory-think`. The data is in [`data/exploratory/`](data/exploratory/). These runs are never added to the confirmatory data.

| Arm | Correct runs | Passed the visible checks | Ended without a build | Calls | Tokens |
| --- | --- | --- | --- | --- | --- |
| `kit-bare` | 7 of 10 | 10 of 10 | 0 | 10 | 43,217 |
| `kit-tests` | 8 of 10 | 10 of 10 | 0 | 19 | 114,651 |

| Stack and slot | `kit-bare` | `kit-tests` |
| --- | --- | --- |
| Django `cart` | correct | correct |
| Django `discount` | correct | correct |
| Django `ledger` | correct | correct |
| Django `signature` | correct | correct, at the sixth call |
| Django `webhook` | wrong | wrong |
| Next.js `cart` | correct | correct, at the fourth call |
| Next.js `discount` | wrong | correct |
| Next.js `ledger` | correct | correct |
| Next.js `signature` | wrong | wrong, after two calls |
| Next.js `webhook` | correct | correct |

- **No floor and no ceiling.** `kit-bare` is at 7 of 10, under the 9 of 10 of the redesign rule. The room for a gain is 3 runs in 10, so the largest difference this design can show is about 30 points, which is d\*.
- **The loop.** 3 runs used more than one call, all in `kit-tests`, and in 2 of them the judge result changed after the first attempt, from wrong to correct. In E04 it was 0 of 24.
- **The output cap.** 2 of the 29 answers reached the cap of 8,192 output tokens and had no content.
- **Speed.** 82 minutes for 20 runs, 245 seconds per run, of which 57 are the model. At that rate the 100 runs take about 7 hours.
- **Memory.** The lowest free memory seen was 2.38 GB. No run was lost.

For comparison, and with no test: the exploratory campaign of E04, with the 7B, gave 4 of 10 correct in each arm.

Proposed by the assistant on 2026-11-29. It runs in its own results directory and is never added to the confirmatory data.

| Item | Value |
| --- | --- |
| Runs | 1 per cell, 20 runs, 10 per arm (the method asks for at least five per arm) |
| What it measures | The minutes per run. Floor and ceiling in each arm, with the hidden pass fraction read as well |
| What is read | The loop: repeated answers, attempts that hit the token cap, compile rate. The transcripts, to check that the answer format of this model is read as intended and that errors in the slot stay visible. The marks of the first answers |
| Redesign rule, copied from E04 (proposed) | Redesign if `kit-bare` is correct in 9 or more of its 10 runs, or if both arms have zero correct runs and their hidden pass fractions sit at the unfilled-slot level of the control table of E04 |

**If both arms are at the ceiling, the design cannot discriminate.** The decision rule calls `undecidable` when every run passes in both arms, whatever the 100 runs show, so they would not be run. The record would not be tagged and would be reported as an exploratory result: for these five slots, this model leaves nothing for the gauge to improve. What follows is for the owner: stop here, or design a new experiment with harder slots, which is a new number and a new instrument hash.

**If both arms are at the floor,** a `refuted` would say that the task was too hard for this model, not that the gauge is useless. The same options apply.

## 4. Results per stack, then pooled

100 runs, 5 per cell, one look, analysed once on 2026-11-30 with the two commands of section 2. The outputs are in [`data/confirmatory/`](data/confirmatory/): `analysis-T25.md`, `analysis-decision-right.md` and `describe.md`.

### Correct runs, the primary comparison

| Stratum | `kit-tests` | `kit-bare` | Difference (points) | Newcombe interval (points) |
| --- | --- | --- | --- | --- |
| Django | 19 of 25 | 20 of 25 | -4.0 | -26.4 to +18.9 |
| Next.js | 18 of 25 | 17 of 25 | +4.0 | -20.5 to +27.9 |
| `cart` | 10 of 10 | 9 of 10 | +10.0 | -18.9 to +40.4 |
| `discount` | 8 of 10 | 9 of 10 | -10.0 | -42.1 to +23.6 |
| `ledger` | 10 of 10 | 10 of 10 | 0.0 | -27.8 to +27.8 |
| `signature` | 0 of 10 | 2 of 10 | -20.0 | -51.0 to +11.2 |
| `webhook` | 9 of 10 | 7 of 10 | +20.0 | -16.0 to +51.4 |
| **Pooled** | **37 of 50** | **37 of 50** | **0.0** | **-17.7 to +17.7** (z_R = 2.05) |

Stack and slot rows use 95% intervals. Exact stratified test, 5 informative strata of 10: one-sided p = 0.6348. No interaction between stacks is flagged.

| Stack and slot | `kit-bare` correct | `kit-tests` correct |
| --- | --- | --- |
| Django `cart` | 5 of 5 | 5 of 5 |
| Django `discount` | 5 of 5 | 5 of 5 |
| Django `ledger` | 5 of 5 | 5 of 5 |
| Django `signature` | 2 of 5 | 0 of 5 |
| Django `webhook` | 3 of 5 | 4 of 5 |
| Next.js `cart` | 4 of 5 | 5 of 5 |
| Next.js `discount` | 4 of 5 | 3 of 5 |
| Next.js `ledger` | 5 of 5 | 5 of 5 |
| Next.js `signature` | 0 of 5 | 0 of 5 |
| Next.js `webhook` | 4 of 5 | 5 of 5 |

- **At the first attempt, calls held equal:** `kit-tests` 34 of 50, `kit-bare` 35 of 50, -2.0 points (-19.6 to +15.8). Secondary, no verdict.
- **On `hidden2` alone,** the independent suite: 37 of 50 in each arm. Every run that passes `hidden2` also passes `hidden`. `hidden` alone passes 42 runs of `kit-bare` and 40 of `kit-tests`, so the independent suite is the one that decides 8 runs.
- **The 26 wrong runs:** `signature` 18 (Next.js 10, Django 8), `webhook` 4 (Django 3, Next.js 1), `discount` 3 (Next.js) and `cart` 1 (Next.js). `ledger` has none.

### The loop, the second part of T25

| Arm | Runs | Attempts | Runs with more than one attempt | Judge result changed | Runs that ended at the call budget |
| --- | --- | --- | --- | --- | --- |
| `kit-bare` | 50 | 53 | 3 | 2 | 0 |
| `kit-tests` | 50 | 95 | 12 | 3 | 7 |

- **Where it repaired.** All 5 changes are from wrong to correct and all are in `cart` on Next.js, 3 with the gauge in view and 2 without. No run went from correct to wrong.
- **Where it did not.** With the gauge in view, `signature` used 47 attempts in 10 runs. The gauge failed 44 of them and the judge failed all 47. 7 runs ended at the budget of 6 calls (4 on Django, 3 on Next.js), and the other 3 passed the 12 checks with wrong code. Without the gauge the same slot was correct in 2 of 10 runs.
- **What it cost.** 66.3% of the tokens of `kit-tests` were spent after the first attempt, against 7.7% in `kit-bare`.

### Whether the decision is right (reported with no verdict)

| Arm | Delivered correct | Known failure | Silent defect | False rejection | Right decisions |
| --- | --- | --- | --- | --- | --- |
| `kit-bare` | 37 | 0 | 13 | 0 | 37 of 50 |
| `kit-tests` | 37 | 7 | 6 | 0 | 44 of 50 |

- **The difference:** +14.0 points, Newcombe interval -2.3 to +29.7, exact one-sided p = 0.0373, positive in both stacks (Django +12.0, Next.js +16.0). The analysis tool prints the word "refuted" for this outcome, because the upper limit of +29.7 is below 30 points. E14 gives no verdict on T22: it was preregistered as a number to report, and T22 stays `supported` for the 7B.
- **Where it comes from.** `signature`: 7 of 10 right decisions against 2 of 10 (+50.0 points, +6.6 to +74.0). As in E04, the gain is in the slot the model cannot write.
- **Detection.** Of the 13 wrong runs of each arm, the gauge in view stopped 7 (53.8%, Wilson 29.1% to 76.8%) and the 4 basic checks stopped 0 (Wilson 0.0% to 22.8%).
- **The silent defects that remain with the gauge in view,** 6: `signature` 3, `discount` 2 and `webhook` 1.

### Tokens and time

| Arm | Tokens | Mean per run | Tokens per correct run |
| --- | --- | --- | --- |
| `kit-bare` | 235,036 | 4,701 | 6,352 (limits 5,069 to 8,682) |
| `kit-tests` | 701,939 | 14,039 | 18,971 (limits 10,630 to 32,755) |

A correct run costs 2.99 times more with the gauge in view (limits 1.08 to 7.13). A run took 5.3 minutes on average, and the model 28% of that.

### Next to E04 (described, not tested)

The two campaigns share the instrument, the harness hash and the design. They are not pooled and no test compares them (section 6).

| Measure | E04, Qwen2.5-Coder 7B | E14, Qwen3.5 9B |
| --- | --- | --- |
| Correct runs, `kit-bare` | 21 of 50 | 37 of 50 |
| Correct runs, `kit-tests` | 19 of 50 | 37 of 50 |
| Difference between the arms | -4.0 points (upper limit +15.5) | 0.0 points (upper limit +17.7) |
| Right decisions, `kit-tests` against `kit-bare` | 37 against 27 of 50 | 44 against 37 of 50 |
| Silent defects with the gauge in view | 13 | 6 |
| Runs that ended without a build | 13 of 100 | 0 of 100 |
| Runs with more than one attempt whose judge result changed | 0 of 24 | 5 of 15 |
| `webhook`, correct runs | 0 of 20 | 16 of 20 |
| `signature`, correct runs | 0 of 20 | 2 of 20 |

### What the model wrote (answer marks, read after the verdict)

[`data/confirmatory/answer-marks.csv`](data/confirmatory/answer-marks.csv) holds the marks of [`bench/controls/answer-marks.mjs`](../../bench/controls/answer-marks.mjs) on the first answer of each run. A mark is a pattern found in the code. It shows that a rule is written in a recognised form, and a missing mark does not prove that the rule is missing.

| Slot | Marks in the first answers, of 20 |
| --- | --- |
| `cart` | Duplicate check 20, empty check 20, integer check 19 |
| `ledger` | Discount as a debit 20, zero discount skipped 20 |
| `webhook` | Compares the amount 19, reads the order status 17 |
| `discount` | Cap 19, threshold 19, ten percent 16, names half-to-even 16 |
| `signature` | Signs the timestamp as received 19, handles the prefix 8 (Django 3, Next.js 5), names the 300 seconds 4 (Django 4, Next.js 0) |

- **No first answer imports a package the skeleton does not install,** and every one of the 100 runs built.
- **`signature` is the slot left.** The first answers show the prefix rule in 8 of 20 and the number of the time window in 4 of 20. In E04 the 300 seconds were written in 20 of 20 first answers. This is a reading for a later design and it was not checked by hand.

## 5. Deviations from the preregistration

The campaign stopped twice and was resumed with the frozen command; no criterion, setting or file of the harness changed. The stops, the end of the campaign and the expectations written during it follow in the order they happened.

### The campaign stopped after 9 runs (2026-11-30, UTC)

**What happened.** The campaign started at 23:31 UTC on 2026-11-29. At about 00:16 UTC the memory guard of the session that launched it stopped the launcher, because the machine was low on memory. 9 runs had finished and a tenth was in progress and left no result. No campaign process survived the stop and no container was left running, so no run was recorded by an orphaned process. Nothing was analysed.

**Cause, as far as it can be told.** The assistant had lowered the threshold of the memory watchdog from the 5.5 GB of the exploratory campaign to 2 GB for this campaign (section 2, Operation), to stop the frequent drops of the Docker file cache. With 5.5 GB the lowest free memory seen in 82 minutes was 2.38 GB. With 2 GB it was 1.55 GB in 45 minutes. The drops that looked useless were holding the margin. The assistant first told the owner that an open browser was the cause; the owner pointed out that the browser had also been open during the exploratory campaign, and he was right.

**Change for the rest of the campaign.** The threshold goes back to 5.5 GB, the setting under which the exploratory campaign finished. Nothing else changes: the campaign is resumed with the same command, directory, model and settings, as section 2 says for a campaign that stops early. The threshold changes how the machine is watched, not what the model receives or what the judge scores. The owner asked for the relaunch on 2026-11-29 (local time).

### The campaign stopped a second time, with 27 runs (2026-11-30, 01:46 UTC)

**What happened.** The campaign resumed at about 00:26 UTC with the threshold at 5.5 GB. At 01:46 UTC the memory guard of the launching session stopped it again. 27 runs had finished. No campaign process survived and no container was left running. Nothing was analysed.

**Memory was not short this time.** The log of the launcher shows 4.69 GB free one poll before the stop and 3.94 GB at the last poll, and 3.84 GB right after. This matches the second stop of E04 (section 5 of that record): the guard acts with about a quarter of the memory free, while the session is idle. With this model the watchdog cannot hold free memory above that level: it dropped the cache 66 times over the two launches and free memory stayed near 4 GB.

**What it means for the rest of the campaign.** A campaign launched from the session will be stopped again. The assistant did not relaunch it: the owner was away and had been told it would not be relaunched without him. The two ways to finish are to launch the same command from a terminal outside the session, or to start the session with the setting that turns the guard off. The command, the directory, the model and the settings do not change, and the 27 runs are kept.

**Resumed on 2026-11-30 at 04:25 UTC, outside the session.** The owner asked the assistant to relaunch it. The assistant set the context of 32,768 tokens again with `docker model configure`, which is the frozen runner configuration, and started the frozen launch command in a terminal window of its own, so that the campaign is not a background command of the session. The command, the threshold of 5.5 GB and the results directory are the same, and the 27 finished runs are skipped. Nothing was analysed before the relaunch.

### The campaign ended (2026-11-30, 11:12 UTC)

- **100 runs, exit code 0.** The third launch, in a terminal window of its own, ran 6 h 47 min without a stop, from run 28 to run 100. The memory guard of the session acted once more during that time and stopped only a script of the assistant that was counting finished runs. The launcher released memory 518 times and dropped the cache 513 times, and the lowest free memory it saw was 1.39 GB.
- **Three launches in all:** 2026-11-29 23:31 UTC (9 runs), 2026-11-30 about 00:26 UTC (to 27 runs) and 04:25 UTC (to 100 runs). The harness skipped the finished runs each time, and the hash and the results directory never changed. `meta.json` records the commit of the tag and no changed file.
- **No fake run is among the 100.** No run has under 2 s of build time per call, the mark of a run recorded without Docker (E04, section 5).
- **No run ended without a build,** so the rebuild audit had nothing to audit and did not run. No run is set aside.
- **One look.** The two analysis commands ran once, on the 100 runs. The assistant read no result before that: the count of finished runs, the memory log and the lines named under "Written during the campaign".
- **The copied report leaves out one section.** `data/confirmatory/report.md` is the harness report without its table of pass rates per hidden test, as in E04. The files of that folder were scanned for local paths and for texts of the hidden suites before the commit.
- **The answer marks were read after the verdict.** They were listed in section 1 as a number to report. Their reading in section 4 is the assistant's.

### The expectations against the results

Written at 01:00 UTC with 17 runs finished (below). All four held.

| Expectation | Result |
| --- | --- |
| T25 ends `refuted` or `undecidable`, a difference between -10 and +15 points | `refuted`, 0.0 points |
| `kit-bare` between 30 and 40 correct runs of 50 | 37 |
| The loop repairs some runs, in fewer than half of the runs that try again | 5 of 15 |
| Fewer than 5 of 100 runs end without a build | 0 |

### Written during the campaign, before any analysis (2026-11-30, 01:00 UTC)

Added by the assistant with 17 of the 100 runs finished. It changes no criterion and no rule. The assistant has read the exploratory results (section 3). Of the confirmatory campaign it has read the count of finished runs, the memory log, and two lines of the campaign log seen while checking that the process was alive: one attempt that failed to build and one run that passed the first hidden suite. Nothing was counted.

**Expectations of the assistant. They are not results.**

- T25 is expected to end `refuted` or `undecidable`, as T11 did in E04: a difference between -10 and +15 points. With `kit-bare` near 7 of 10, the largest gain the design can show is about 30 points.
- `kit-bare` is expected between 30 and 40 correct runs of 50. In E04 it was 21 of 50.
- The loop is expected to repair some runs, in fewer than half of the runs that try again. In E04 it repaired none of 24.
- Fewer than 5 of the 100 runs are expected to end without a build. In E04 they were 13.
- If these hold, the difference that matters is between the two campaigns, the model of E04 and this one, and this design describes that difference and does not test it.

### Before the campaign (2026-11-29)

- **The reference was validated again.** `validate-gold --stacks nextjs,django` passed 59 of 59 on both stacks on 2026-11-29, after the exploratory campaign and before the tag.
- **What the assistant saw.** To read the result of that validation the assistant printed the last lines of its output, which list the tests of the second hidden suite as they pass. Six test descriptions of `hidden2` entered the context of the assistant that way. No value and no code of a hidden suite was read. The designs written that day (the parameters of E12 and the mutants of E11) were written before this and by other agents. The descriptions are not copied into any record or prompt, and the assistant does not use them in a design. From now on only the summary lines of a validation are read.

## 6. Limits

What a result of E14 can and cannot mean, written before it runs:

- **The model changes in three ways at once.** Qwen3.5 9B differs from Qwen2.5-Coder 7B in generation, in size and in specialization: it is a later generation, it is larger, and it is a general model where the 7B was trained for code. A difference between the two campaigns is not attributed to one of them.
- **A 9B is not the large model of the article.** "The same thing happens" would refute T25 for this model only. It would say nothing about a model of tens or hundreds of billions of parameters, and it does not answer T6.
- **The comparison with E04 is between two campaigns on the same frozen instrument.** It is described and not tested. The runs of E04 are not pooled with those of E14, and no test compares the two models.
- **A different gauge size.** As in E04, `kit-bare` is decided by 4 checks and `kit-tests` by 12, and T22 and T25 do not separate what the model sees from the size of the gauge that decides.
- **The feedback filter can hide an error.** In E04, one retried run saw that the build failed and no error, because the error was in an installed file and the harness removes lines that quote installed files. A model that does repair would lose runs to this. It would cap the loop and would be a property of the instrument, not of the model.
- **Memory.** A model that does not fit in video memory changes speed and memory. The campaign time and the stops are reported, and they do not change what the model receives or what the judge scores.
- **Slots are strata, not a sample.** As in E04, ten pairs of stack and slot carry the information. A verdict does not extend to other slots.
- **Authorship.** The piece, the public tests and `hidden` have the same author. `hidden2` is independent.
- **One task, one run of the design.** Nothing here speaks of writing a whole service.

## 7. What changes

### After the report (2026-11-30)

- **Registry:** T25 is `refuted` for Qwen3.5 9B, two stacks and five slots. T22 and T11 keep their verdicts, which are for the 7B.
- **Roadmap:** E14 is done. The instrument is free: new arms may now change the harness hash. The next step of the package of 2026-11-29 is the run of E11 stage 1, which needs Docker and no model.
- **For the design of E12, as a proposal of the assistant.** With this model `kit-bare` is correct in 28 of 30 runs of `cart`, `discount` and `ledger`, in 7 of 10 of `webhook` and in 2 of 10 of `signature`. A ladder run with Qwen3.5 9B would start near the ceiling in three slots and would have most of its room in `signature`. With the 7B, `kit-bare` was correct in 21 of 50 runs and in none of `signature` or `webhook`. The owner decides the model of E12.
- **For the gauge.** With the gauge in view 6 wrong runs still passed the 12 checks, 3 of them in `signature`. That is the question of [E11](../E11-gauge-replay/README.md).
- **The publication.** The draft of 2026-11-29 was held to be rewritten around this result. The owner publishes.

Written before the run:

- **Registry:** T25 stays `proposed` until the owner confirms the criteria and the model. After that it moves to `designed`, and to `preregistered` at the tag. Nothing is registered by this record.
- **Roadmap:** it unblocks the first measurement of T25. It does not block anything: E14 runs on the frozen instrument and must run before the new arms of E12 land (section 2).
- **Next:** the load check, then the exploratory campaign, then the owner's confirmation of the criteria, then the tag `prereg/E14` and the confirmatory campaign.

### Open design questions and what the owner must decide

The record cannot be tagged until the owner answers 1 to 4. Each question holds a proposal of the assistant of 2026-11-29.

| # | Question | Proposal and what depends on it |
| --- | --- | --- |
| 1 | **The criteria.** Is the primary comparison `kit-tests` against `kit-bare` on correct runs, with the E04 test, strata, alpha 0.025 and d\* = 30 points? | Proposed in section 1. It follows the owner's "same experiment, changing only the model". A different d\* changes the number of runs the plan needs |
| 2 | **The loop.** Does the second half of T25 (the loop repairs wrong answers) stay as a secondary result without a verdict, or does it get its own thesis with its own criterion? | Proposed: secondary. A new thesis would need a new number and its own rule before the tag, because the method asks for one primary comparison per thesis and never reuses a number |
| 3 | **The model.** Qwen3.5 9B, 4-bit, and which file? The 4B as an alternative? | The 9B is proposed. If the load check shows that it does not fit the machine with the context of E04, the options are: the 4B (a smaller model than the one it is compared with, so it would not be "a more capable model"); a smaller context, which is a change to the settings and a limit; or no run |
| 4 | **The reasoning mode.** On or off? | Off is the default of the small models, and the one that keeps the tokens per run near E04's. On would change the tokens per run, the minutes per run, and the 8,192 cap, which could cut an answer. It is a setting to fix before the tag, and a difference from E04 in itself |
| 5 | **The memory guard and who resumes.** If the campaign stops for memory, may the assistant resume it, as in E04 after the owner's instruction of 2026-11-21? | Proposed: the same rule, with the watchdog and the parent check of section 2. The owner decides |
| 6 | **The ceiling or the floor.** What happens if the exploratory campaign shows one? | Proposed in section 3: the record is not tagged, the result is reported, and the owner chooses between stopping and a new design |
| 7 | **The order against E12.** E14 must run before any new arm lands | Proposed: E14 first, then the arms of [E12](../E12-piece-knowledge/README.md). If the owner prefers the reverse, E14 runs from a checkout of the tag `prereg/E04` |

The load check and the two campaigns each need the owner's instruction to run a model.
