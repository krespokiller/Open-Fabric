# E15: Full-task pilot with Qwen3.5 9B

**Designed, not run.** This exploratory pilot asks one question: with Qwen3.5 9B, is the full checkout task off the floor? The 7B scored 0 correct runs in 34 ([E01](../E01-pilot-full-task/README.md) and [E03](../E03-exploratory-loop-fixes/README.md)). The comparison that decides the idea, assembling against writing from scratch, needs to know whether writing from scratch gives anything with a local model. 20 runs, two arms, two stacks, one look. It has no thesis, no criterion and no verdict, and its runs are never pooled with confirmatory data.

| Field | Value |
| --- | --- |
| Status | `designed` |
| Kind | exploratory. No thesis, no criterion, no verdict, never pooled with confirmatory data |
| Dates | Designed 2026-11-30. Not run |
| Theses | None. It informs [E05](../E05-line-vs-workshop/README.md) (T14, T15, T16, T20), defined in [`docs/theses.md`](../../docs/theses.md) |
| Research questions | None assigned. The question is the floor of the full task with this model |
| Scope | Next.js and Django; Qwen3.5 9B (Q4_K_M) on a local GPU, reasoning on; the checkout task; arms `bare` and `tests` |
| Tag and hash | No tag. Harness hash: `<PLACEHOLDER: written here at launch>`. Commit: `<PLACEHOLDER: written here at launch>` |
| Data | None yet. After the run, `data/` will hold `runs.csv`, the harness report and `attempts.csv`, as in E03 |

## 1. Verdict per thesis

None. An exploratory run gives no verdict. Its job is to find a floor or a ceiling. The three readings of the result, fixed before any data, are in section 2 (rule 2). They are readings of the floor, not verdicts on a thesis.

## 2. Design as preregistered

Nothing is preregistered: no tag, no frozen hash. This is the design written before the run, so that the reading of the data cannot move after it.

### Who decided what

- **The owner's words.** On 2026-11-30 the owner asked what should run first on the tuned instrument, then said: "could you double check what run first? i mean. do it by yourself".
- **The assistant's reading.** The assistant chose this pilot over [E12](../E12-piece-knowledge/README.md) and reads that sentence as the go-ahead to run it once the instrument is tuned. The owner can withdraw it.
- **Why the pilot first, as the assistant's reasoning.** It needs no new code. With the 9B, the product of the five slot rates of `kit-bare` in [E14](../E14-engine/README.md) (section 4) is about 11%: 0.9 x 0.9 x 1.0 x 0.2 x 0.7, which is arithmetic on existing counts (`cart`, `discount`, `ledger`, `signature`, `webhook`) and not a result. Whether the stations must improve before any line is built depends on what writing from scratch gives. E12 needs three new arms and seven open decisions (its section 7).
- **The design.** Every design detail below is the assistant's, written on 2026-11-30 before any run.

### The design

| Item | Value |
| --- | --- |
| Arms | `bare` (the task only) and `tests` (the task, the public tests and their results), as in [E03](../E03-exploratory-loop-fixes/README.md). `docs`, `of-spec` and `of-code` are left out: they are the piece-as-document design of E01, which the project left |
| Stacks | Next.js and Django, in Docker |
| Model and settings | `hf.co/bartowski/Qwen_Qwen3.5-9B-GGUF:Q4_K_M`, with the runner configuration and the reasoning mode of [E14](../E14-engine/README.md) (section 2): context 32,768, reasoning on as the runner starts the model. Temperature 0.2, call budget 6 as in E03 |
| Output cap | **16,384 tokens per call. E03 and E14 used 8,192.** See the reason below |
| Task | The checkout service of [E01](../E01-pilot-full-task/README.md), built from the skeleton |
| Runs per cell and call budget | 5 runs per cell, 4 cells, 20 runs, 10 per arm (the method asks for at least five per arm, [`docs/method.md`](../../docs/method.md), "Exploratory campaign"). At most 6 calls per run |
| Instrument | The hidden judge as tuned on 2026-11-30 (23 tests in `hidden`, 26 in `hidden2`), plus whatever the coverage of the rules outside the slots closes before the launch. Test counts at launch: `<PLACEHOLDER: written here at launch>` |
| Harness hash | `<PLACEHOLDER: written here at launch, from meta.json of the results directory>` |
| Results directory | `results/E15-full-task-pilot`, used only for this pilot |
| Looks | One, after the 20 runs. Block 1 is read only for the reason in rule 1 |

**Why the cap is 16,384.** Measured on 2026-11-30: the reference service is about 18,800 characters of source in Next.js and about 15,400 in Django (files under `gold`, lock files and migrations left out). With this model the reasoning counts against the output cap ([E14](../E14-engine/README.md), section 2). At 8,192, a whole service plus its reasoning may not fit in one answer, and the floor would be made by the setting. This is a named difference from E03. A larger cap leaves less room for the prompt inside the same context of 32,768: that is the assistant's reading, and rule 1 watches for it.

### Launch

Terminal window of its own, never a background command of an assistant session ([`docs/runbook.md`](../../docs/runbook.md), section 4; [`CLAUDE.md`](../../CLAUDE.md)). The launcher keeps its default memory threshold of 5.5 GB. [E14](../E14-engine/README.md) lowered it to 2 GB and the campaign stopped; see its section 5.

Before the launch, set the context of the runner, as in E14: `docker model configure --context-size 32768`.

The command, from `bench/`:

```
node controls/campaign.mjs --log results/E15-full-task-pilot.launcher.log -- node src/cli.mjs run --model "hf.co/bartowski/Qwen_Qwen3.5-9B-GGUF:Q4_K_M" --base-url http://localhost:12434/engines/v1 --stacks nextjs,django --arms bare,tests --runs 5 --budget 6 --temperature 0.2 --max-tokens 16384 --out results/E15-full-task-pilot
```

From PowerShell, in a window of its own:

```powershell
Start-Process powershell -WorkingDirectory <repo>\bench -ArgumentList "-NoExit","-Command","node controls/campaign.mjs --log results/E15-full-task-pilot.launcher.log -- node src/cli.mjs run --model hf.co/bartowski/Qwen_Qwen3.5-9B-GGUF:Q4_K_M --base-url http://localhost:12434/engines/v1 --stacks nextjs,django --arms bare,tests --runs 5 --budget 6 --temperature 0.2 --max-tokens 16384 --out results/E15-full-task-pilot"
```

The harness runs run 1 of every cell first, then run 2, and so on (`bench/src/matrix.mjs`), so block 1 is the first 4 runs of the campaign. A campaign that stops is resumed with the same command and directory ([`docs/runbook.md`](../../docs/runbook.md), section 5), unless rule 1 says to restart.

### Rules fixed before the data

1. **Block 1 and the stop.** Block 1 (the first run of each cell, 4 runs) is read only for speed, the output cap and context errors. If in more than 1 of those 4 runs an attempt ends at the cap having applied no file, or the runner returns a context error, the campaign stops, the record says why, and it restarts in a new directory with the changed setting named. Otherwise nothing changes until the 20 runs end.
2. **Reading of the result.** Three cases:
   - **(a) Off the floor:** at least 1 correct run of 20.
   - **(b) Partial:** no correct run, and the median hidden pass fraction of the 20 runs is at least 50% in each hidden suite.
   - **(c) Floor:** anything else.

   A correct run passes every test of both hidden suites ([`docs/method.md`](../../docs/method.md), "Metrics"). A run that does not build counts as 0 tests passed, as in the tables of [E03](../E03-exploratory-loop-fixes/README.md) (section 4).
3. **What each case leads to, as a proposal for the owner and not a decision:**
   - **(a)** The comparison of assembling against writing from scratch can run with this local model. The assistant proposes to un-park E05.
   - **(b)** Writing from scratch builds services that mostly work, so the comparison needs the pass fraction next to the correct runs.
   - **(c)** Writing from scratch is at the floor with a local model. A line arm only needs to be above zero to read, and a fair workshop needs a stronger model, whose cost is estimated before asking for a budget.
4. **No other use.** No run is added to any confirmatory data. One look, after the 20 runs.

### What is reported

- Per arm and stack: correct runs; hidden pass fraction per suite (median and range); attempts that built; attempts that applied new files; attempts at the output cap; identical retries; calls, tokens and minutes per run.
- For `tests`: the four classes of the gauge against the judge (delivered correct, known failure, silent defect, false rejection, as in [E14](../E14-engine/README.md), section 4).
- Next to [E03](../E03-exploratory-loop-fixes/README.md), described and not tested.

### Expectation written before the run

This is the assistant's guess, not a result: 0 to 3 correct runs of 20, and more builds in Django than in Next.js. The 7B built in Django and not in Next.js ([E03](../E03-exploratory-loop-fixes/README.md), section 4).

## 3. Controls and the exploratory run

| Control | Result |
| --- | --- |
| Reference | The reference passes 61 of 61 in four stacks (2026-11-30). If the coverage of the rules outside the slots changes `bench/suites/` or `bench/stacks/` before the launch, `validate-gold` and the selftest are repeated on the new hash first ([`CLAUDE.md`](../../CLAUDE.md), "Rules") |
| Selftest | Passed |
| Empty | Not repeated for the tuned judge. [E02](../E02-no-model-controls/README.md) ran the empty control for the judge of its date |
| Can it fail | Yes. Case (c) is a plausible outcome, and it is what the 7B gave in 34 runs |
| Denominator | Defined at zero. The pass fraction has a fixed denominator, the tests of each hidden suite. No ratio divides by correct runs |
| Load check | [E14](../E14-engine/README.md) (section 3) stands for this model and context of 32,768. The cap of 16,384 was never loaded with this model: the first call of block 1 is the check |
| Time per run | Unknown. Beyond "E14 took 5.3 minutes per run on one slot" ([E14](../E14-engine/README.md), section 4), the record gives no estimate. The full task asks for a whole service per call, which is not the size of one slot |
| Exploratory run | This record is the exploratory run |

## 4. Results per stack, then pooled

Not run yet.

## 5. Deviations from the preregistration

Not run yet.

## 6. Limits

- **One model, one task, two stacks.** The result says nothing about another model or another task.
- **Reasoning and a larger cap differ from E03.** E15 next to E03 is a description, not a test. The model, the reasoning, the cap and the number of runs per cell all differ.
- **The visible gauge of `tests` sees few rules.** In [E11](../E11-gauge-replay/README.md) stage 1 the 12 public checks catch 8 of the 27 slot rules. A run can pass every check `tests` sees and still fail the judge.
- **Ten runs per arm tell a floor from a non-floor and nothing finer.** With 20 runs, a correct rate that is small but above zero can still read as (c).
- **Exploratory.** There is no thesis, criterion or verdict, and these runs are never added to confirmatory data.
- **Authorship of the judge.** `hidden` has the same author as the piece. `hidden2` is independent.

## 7. What changes

When it reports, per rule 3 of section 2. These are proposals of the assistant:

- **Registry:** no status changes. It has no thesis.
- **Roadmap:** case (a) un-parks E05 for this model, if the owner agrees. Case (b) adds the pass fraction to the readout of the comparison. Case (c) asks for an estimated cost of a stronger model before a budget.
- **Next:** by case, as rule 3 of section 2 says: (a) E05 with this local model; (b) E05 with the pass fraction next to the correct runs; (c) a costed proposal for a stronger model.

### Open design questions and what the owner must decide

| # | Question | Proposal and what depends on it |
| --- | --- | --- |
| 1 | **The go-ahead.** Does the owner keep the reading of "do it by yourself" as permission to run this pilot once the instrument is tuned? | Section 2 reads it so. The owner can withdraw it, and then the pilot does not run |
| 2 | **The cap.** Is 16,384 accepted as a named difference from E03 and E14? | Proposed, with the reason in section 2. If rule 1 stops the campaign for the cap or for a context error, the setting changes and the campaign restarts in a new directory |
| 3 | **Before the launch.** The harness hash, the commit and the test counts are written into this record once the coverage of the rules outside the slots has landed | Placeholders in the table of section 2 mark them |
| 4 | **The analysis of the gauge classes.** Whether the analysis tools print the four classes for the full-task arms `bare` and `tests` was not checked when this record was written | If they do not, the classes are counted from `attempts.csv` and the transcripts, and the record says so |

The run needs the owner's instruction, as every model run does.
