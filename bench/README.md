# openfabric-bench

An experiment that measures one thing: **does a small model build correct software with fewer tokens when it works from verified OpenFabric pieces, instead of writing everything from scratch or from documentation?**

[Español](README.es.md)

## Design

Every arm gets the same task ([task/task.md](task/task.md)): a checkout service with a new-customer discount (half-to-even rounding and a cap), idempotency, stock that never goes negative under concurrency, an HMAC-signed payment webhook, a balanced ledger and authorization. Same model, same maximum number of calls, same starting project per stack.

| Arm | What the model gets besides the task | Feedback after each attempt |
| --- | --- | --- |
| `bare` | nothing | build/start + 4 smoke checks |
| `docs` | library and framework documentation for the stack, Context7-style ([arms/docs](arms/docs)) | build/start + smoke |
| `tests` | the list of public tests | build/start + smoke + 8 public tests |
| `of-spec` | the OpenFabric piece `commerce.checkout`: rules, examples, invariants, reference design ([piece.md](arms/openfabric/piece.md)) | build/start + smoke + 8 public tests |
| `of-code` | the piece **already installed as read-only code**; the model mounts it and fills the discount slot | build/start + smoke + 8 public tests |

**Stop rule (same for every arm):** a run stops when every check its arm can see passes, or when the budget runs out, so arms that see more checks may use more calls. **`tests` is the control:** it has the same feedback and stop rule as `of-spec`, without the piece, so `of-spec` versus `tests` measures the value of the piece rather than the value of having tests.

**The judge** is a hidden suite of 23 black-box HTTP tests ([suites/hidden.mjs](suites/hidden.mjs)) that no model ever sees. It runs at the end of each run on a fresh start with an empty database. A second hidden suite of 26 tests ([suites/hidden2.mjs](suites/hidden2.mjs)) was written by an agent that read only the task and the suite helpers, never the piece or the first suite; its score is reported separately to check that results do not depend on who wrote the judge. Its values differ from those in the task, the piece and the public tests.

**Stacks:** Next.js 16 + Postgres (primary; the only one with a code piece), Django 5.2, Spring Boot 3.5 and Laravel 12, all on PostgreSQL.

**Per-run metrics:** input and output tokens, calls, attempts, hidden tests passed, wall time and stop reason. **Headline metric:** total tokens per passed hidden test.

## Coding agents

Since 2026-12-22 the model can also be a coding agent that runs commands. The model is an adapter behind a port (`src/solvers/`), and so is the catalog of pieces (`src/catalog/`), so an agent and a local model answer the same task and face the same judge.

| Port | Adapters | Option |
| --- | --- | --- |
| Solver | `chat` (any OpenAI-compatible server), `claude-code`, `codex` (`--model local:NAME` uses a local model through Ollama) | `--solver` |
| Catalog | `sqlite` (one local file), `engram` ([Engram](https://github.com/Gentleman-Programming/engram), found in `PATH` or in `ENGRAM_BIN`) | `--catalog` |

`codex` was written against the help of its command line and has not run a real task yet.

| Arm for agents | What the agent gets besides the task |
| --- | --- |
| `workshop` | nothing |
| `checklist` | a short list of the risks that the piece covers, as text ([arms/checklist.md](arms/checklist.md)) |
| `line` | the command `pieces`: a local catalog with 11 reviewed pieces ([arms/catalog](arms/catalog)) |
| `workshop-gauge` | the command `gauge`: checks against its own running service, written by an author who saw neither the pieces nor the judge ([arms/gauge](arms/gauge)) |
| `line-gauge` | both commands |
| `workshop-contract`, `line-contract` | the same as `workshop` and `line`, with a `gauge` made from contracts that agents wrote from the brief. `--contracts DIR` holds `<task>-<run>.mjs`, and `<task>-<run>.2.mjs`, `.3.mjs` for more authors |

| Task (`--task`) | What it is | Judge |
| --- | --- | --- |
| `checkout` | the task of this page | `hidden`, `hidden2` |
| `extended` | the same plus [extension.md](task/extension.md): rules that no piece carries | the same and `hidden3` |
| `brief` | [brief.md](task/brief.md): what a client would write, without the risks | `functional` and `hazards` of `suites/brief.mjs` |
| `booking`, `giftcards`, `dispatch` | three briefs of other businesses, in [task](task): appointments with a deposit, gift cards, couriers with cash. The only tasks with a gauge | `functional` and `hazards` of `suites/<task>.mjs` |
| `stock`, `rental`, `invoices`, `classes`, `timesheets`, `takeaway` | the held-out exams of [gauge-lab](gauge-lab/heldout). Whoever works on the kit opens only `brief.md`. No reference here, so `validate-gold` does not take them; each exam proves itself on its own reference | `judge.mjs` of its folder, one suite |

```bash
node src/cli.mjs run --solver claude-code --model haiku --task brief --stacks nextjs --arms workshop,checklist,line \
  --runs 5 --budget 1 --max-cost-usd 3 --runtime native --pg-admin-url postgres://... --catalog engram
```

The agent runs in a Linux sandbox where this repository looks empty, without web tools and with secrets that are not the judge's. It needs root or user namespaces, and every task but `checkout` has a reference only for Next.js. Since the evening of 2026-12-22 the agent also gets an empty `/tmp` of its own. **An agent run costs money: `--max-cost-usd` is a limit per run.**

`runs.csv` ends with `solver`, `task`, `cost_usd`, `turns`, `hidden3_passed` and `hidden3_total`. For `brief` and the three briefs, the columns `hidden_*` hold `functional` and `hidden2_*` hold `hazards`.

### Project memory

The decisions and results of the project are also in Engram, project `open-fabric`. To load them on a machine, from the root of the repository: `engram sync --import`, then `engram search "<words>" --project open-fabric`. The records in `experiments/` and `docs/` are the source; the memory only points to them.

`engram sync` writes the name of the user and the working directory into what it exports. Save from `/`, export with `USER=openfabric`, and read the result before you commit it.

## What has been validated

| Stack | Reference implementation | Validated |
| --- | --- | --- |
| Next.js | 61/61 tests (smoke, public, both hidden suites) | Docker (2026-11-30) |
| Django | 61/61 | Docker (2026-11-30) |
| Spring Boot | 61/61 | Docker (2026-11-30) |
| Laravel | 61/61 | Docker (2026-11-30) |

Mutation checks confirmed that the judge catches a stock race (H15), a missing signature check (H16), a replay that creates a second order (H09, H10) and a discount without cap or half-even rounding (H05 to H07). An independent review looked for bias and bugs; its findings are fixed. Docker mode has been validated on all four stacks, but step 1 below is still mandatory on every new machine.

## Quick start

```bash
# 1. The judge must be fair on your machine: all four stacks must report 61/61 and some charge requests.
node src/cli.mjs validate-gold

# 2. The harness end to end with a fake model (no tokens spent).
node src/cli.mjs selftest --stacks nextjs,django

# 3. A model in Docker Model Runner (Docker Desktop: Settings > AI > enable Model Runner and host-side TCP on 12434).
docker model pull hf.co/bartowski/Qwen2.5-Coder-7B-Instruct-GGUF:Q4_K_M
docker model configure --context-size 32768 hf.co/bartowski/Qwen2.5-Coder-7B-Instruct-GGUF:Q4_K_M

# 4. A pilot: 9 cells x 3 runs.
node src/cli.mjs run --model hf.co/bartowski/Qwen2.5-Coder-7B-Instruct-GGUF:Q4_K_M --stacks nextjs,django --runs 3 --budget 6 --label "pilot"

# 5. The full matrix: 17 cells x 5 runs.
node src/cli.mjs run --model hf.co/bartowski/Qwen2.5-Coder-7B-Instruct-GGUF:Q4_K_M --runs 5 --budget 8
```

The default `--base-url` is `http://localhost:12434/engines/v1`; any OpenAI-compatible endpoint works (`--base-url`, `--api-key`). `ai/qwen2.5-coder` is no longer on Docker Hub. Use a **single-file** GGUF: multi-file (split) GGUFs such as the official `Qwen/Qwen2.5-Coder-7B-Instruct-GGUF` fail to load in Docker Model Runner with `invalid split file name`. A 7B model on CPU is not viable for the pilot: on a 12-core machine we measured ~2 output tokens/s, about 40 minutes per call, so enable GPU inference. The llama.cpp default context of 4,096 tokens is too small: first prompts are 2,400 to 4,300 tokens and later ones include the code written so far. A context overflow stops the matrix with a clear message instead of being scored as a model failure.

Re-running with the same `--out` directory resumes: finished runs are skipped, and runs that hit environment errors (model server down, Docker out of disk, container clock skew) are retried; they are never counted. The harness refuses to resume if the model, temperature, budget, slot list or any experiment file changed.

Results land in `results/<dir>/`: `report.md` (tables per stack and arm with mean ± sd, per-test pass rates, correct at the first attempt, stop reasons, uncounted runs, hashes, machine), `runs.csv`, `attempts.csv`, and `runs/*/` with `metrics.json`, `transcript.jsonl` and the produced `workspace/`.

### The hidden suites after every attempt

Both hidden suites also run after every attempt, on the same running app that the visible checks just used, and the result is recorded (`judgeCorrect`, `judgeTestsRun`, `judgeFirstFail` and `judgeMs` in the attempt's entry of `metrics.json`). It exists so that arms can be compared with the calls held equal (every arm scored at its first attempt) and so that the sensitivity and specificity of the gauge can be estimated per attempt. The model never sees any of it: the judgement runs after the logs for the model were read, it stops at the first failing test, it is not part of the feedback, the history or the transcript, and the stop rule still reads the visible checks only, so the prompts and the number of calls do not change. The final judgement on a fresh build with an empty database, which runs every test, remains the primary metric. If the last attempt and the final judgement ever disagree on the same code, the report warns and the selftest fails.

### `runs.csv` columns

One row per run, in the order of `runs/`. The first 20 columns are fixed for compatibility; new columns are only appended.

| Column | Meaning |
| --- | --- |
| `stack`, `arm`, `run` | The cell and the run index (1-based). A kit arm is `kit-bare.<slot>` or `kit-tests.<slot>` |
| `calls` | Model calls used |
| `prompt_tokens`, `completion_tokens`, `total_tokens` | Input, output and total tokens, summed over the calls. `tokens_estimated` is `true` when the server reported no usage and they are characters / 4 |
| `hidden_passed`, `hidden_total` | Tests passed and run in the first hidden suite |
| `hidden2_passed`, `hidden2_total` | The same for the second hidden suite |
| `stop_reason` | `visible_checks_pass` or `budget` |
| `built_final` | The final fresh build started |
| `wall_ms`, `model_ms`, `build_ms` | Wall time, time in model calls and time building |
| `slot` | The slot a kit run fills (`discount`, `cart`, ...). Empty for the full-task arms |
| `gauge_pass` | `1` when every check visible to that arm (smoke, plus the public tests for `tests`, `of-spec`, `of-code` and `kit-tests`) passed in the last attempt, else `0`. It is the stop rule: `1` exactly when `stop_reason` is `visible_checks_pass` |
| `correct` | `1` when the run passes every test of both hidden suites (and both suites ran), else `0`. The report's "Runs passing both suites" counts these |
| `first_correct` | `1` when the hidden suites passed in full on the state after attempt 1, else `0`. Empty for results recorded before the per-attempt judgement |
| `first_correct_attempt` | The number of the first attempt whose state passed both hidden suites in full. Empty when no attempt did, and for older results |
| `judge_agrees` | `1` when the hidden judgement of the last attempt equals the final judgement (both say correct, or both say not), else `0`. A `0` means the judge gave two answers on the same code and the instrument must be checked. Empty for older results |

### `attempts.csv` columns

One row per attempt of every run, next to `runs.csv`. It holds counts and flags only, never a hidden test id or name.

| Column | Meaning |
| --- | --- |
| `stack`, `arm`, `slot`, `run` | As in `runs.csv` (a kit arm is `kit-bare.<slot>`) |
| `attempt` | The attempt number, from 1 |
| `built` | `1` when the app built and started |
| `visible_passed`, `visible_total` | Visible checks passed and run in that attempt |
| `gauge_pass` | `1` when the app built and every visible check passed in that attempt |
| `judge_correct` | `1` when the hidden suites passed in full on that attempt's state, else `0`. Empty for results recorded before the per-attempt judgement |
| `prompt_tokens`, `completion_tokens` | Tokens of that attempt's model call |

### Controls

A control answers a question the method asks before any experiment runs (`docs/method.md`). `controls/unfilled-slots.mjs` is the control "Empty" of the kit arms: for each slot of each stack it installs the reference, leaves that one slot as its unfilled stub (exactly what a kit run starts from), starts the app on an empty database, resets the payment mock and runs `smoke`, `public`, `hidden` and `hidden2` on that instance. It prints one row per stack and slot with the counts of each suite, writes the same rows to `<out>/unfilled-slots.csv` and never prints or writes a hidden test id, name or value.

```bash
node controls/unfilled-slots.mjs --stacks nextjs,django [--slots cart,ledger] [--out results/<dir>]
```

It needs Docker and takes roughly 15 to 25 minutes for two stacks and five slots. Read the exit code: `0` means every control built, started and failed at least one test in each hidden suite, so no unfilled slot is correct by construction; `1` means a control passed a hidden suite in full, or did not build or start (it then says nothing), or the arguments were wrong, with one line per problem on stderr; `2` means an environment error (Docker, database). The first and last lines of stdout are the experiment hash before and after; the script exits `1` if they differ.

`controls/` is outside the experiment hash on purpose (the hash covers `task/`, `arms/`, `suites/`, `src/` and `stacks/`), so a control can be added or changed without changing the instrument. The script only imports from `src/`; it refuses an `--out` folder inside a hashed folder. The control can be interrupted and run again with the same `--out`; it continues where it stopped (each row is appended to the CSV as soon as its cell is judged, finished cells are skipped, and a CSV recorded under another experiment hash is refused).

`controls/rebuild-audit.mjs` applies the audit rule for runs that ended without a build: for every run folder whose `metrics.json` has `builtFinal` false, it builds and starts the final `workspace/` again with the harness's own function (`startApp`), then stops it. Usage, from `bench/`: `node controls/rebuild-audit.mjs --runs results/<dir>/runs [--csv <file>]`. If the workspace builds and starts, the row reads `machine failure` (the recorded failure was the machine's and the run is repeated); if it fails again, it reads `model error`. It prints one row per audited run, a last line `audited N, machine failures M, model errors K, skipped S`, and writes `rebuild-audit.csv` next to the `--runs` directory (or to `--csv`). Exit code: `0` no machine failure, `1` at least one, `2` bad arguments, a missing directory or an environment error (an unrecognised machine problem is not classified). It needs Docker and never changes a run folder: it builds from a copy in a temporary directory and removes it afterwards.

`controls/answer-marks.mjs` reads what the model wrote in a kit campaign. For the first answer of every run it looks for the rules of the slot in the code: whether a `signature` answer handles the `sha256=` prefix, whether a `webhook` answer reads the status of the order, whether a `discount` answer uses the default rounding of the language, and so on. A mark says the rule is written in the code, not that the code is right. Usage, from `bench/`: `node controls/answer-marks.mjs --results results/<dir> [--csv <file>]`. It prints one line per stack, slot and mark, and the CSV has one row per run and mark. It reads `runs.csv` and the transcripts, never `metrics.json` or the hidden suites, and it needs no Docker and no model. Its unit tests check the marks against the reference of each slot (`test/answer-marks.test.mjs`).

`controls/rule-coverage.mjs` is stage 1 of E11: which gauge notices when one rule of the task is missing? For each of the 27 rules in `controls/mutants/rules.json` it installs the reference with one slot replaced by a mutant that lacks that rule (54 mutants under `controls/mutants/<stack>/<slot>/`), builds it, starts it on an empty database and judges it with the 4 basic checks, the 12 public checks and the two hidden suites. With `--answers results/<dir>` it also replays the distinct wrong first answers of a kit campaign, with the number of runs each stands for. It first runs the reference of each stack with nothing removed and stops with exit code 1 if that does not pass every gauge. It writes `rule-coverage.csv` (counts per suite and an outcome per gauge: `caught`, `let through` or `build stops it`) and prints, under "The judge cannot see it", the mutants that every gauge lets through. It needs Docker and no model, never prints the name of a hidden test, and continues where it stopped when run again with the same `--out`. Usage, from `bench/`: `node controls/rule-coverage.mjs --stacks nextjs,django [--slots a,b] [--rules S1,W1] [--answers results/<dir>] --out results/<dir>`.

`controls/rejudge.mjs` judges services that are already built with one more suite, written after the runs. It costs no model run. Every suite it uses must first pass whole on the reference. `controls/outage.mjs` is one of those suites: the payment provider goes down during a purchase and comes back.

`controls/campaign.mjs` runs one command as a child process and watches the free memory of the machine while it runs. Usage, from `bench/`: `node controls/campaign.mjs [--free-gb 5.5] [--poll-seconds 20] [--process com.docker.llama-server] [--log <file>] -- <command> [args...]`. When free memory is under the threshold it asks Windows to release the idle pages of the model server (`EmptyWorkingSet`), and if the next poll is still low it drops the file cache of the Docker virtual machine. If the launcher loses its parent process or is interrupted, it stops the child and its whole process tree, so an orphaned campaign cannot record fake runs (`--ignore-parent` turns that check off for a detached launch). It exits with the code of the child and prints how many times it released memory, how many times it dropped the cache and the lowest free memory seen. These are the two fixes that E04 needed to finish its campaign. Launch it in a terminal window of its own, not as a background command of an assistant session: the session stops its idle background commands when about a quarter of the memory is free, which stopped E04 twice and E14 twice. From PowerShell: `Start-Process powershell -WorkingDirectory <repo>\bench -ArgumentList "-NoExit","-Command","node controls/campaign.mjs --log results/<dir>.launcher.log -- node src/cli.mjs run ..."`. The window must stay open until the campaign ends.

## Rules for a credible result

1. Fix the success criterion before running and publish it before the numbers: use the decision rule in [`docs/method.md`](../docs/method.md) (section "The decision rule"), with its smallest difference that matters preregistered.
2. Never edit experiment files after seeing results. The report prints the experiment hash and each suite's SHA-256.
3. Publish everything, including runs where OpenFabric loses.
4. At least 3 runs per cell, ideally 5: the same task can vary up to 30x in tokens between runs.
5. Check the report's token-usage warning: some llama.cpp-based servers report only non-cached prompt tokens.

## Limitations

- One piece only (checkout), not a catalog.
- The same author wrote the piece and the first hidden suite. Hidden values differ, every arm's task states the same rules and the references pass 100%. A second hidden suite (`hidden2`) was written by an agent that never saw the piece or the first suite; a suite written by an independent person would be stronger still.
- `of-code` is partly correct by construction: its installed code is the reference validated against the judge, so its result measures mounting and slot-filling, not the piece's correctness.
- The `docs` bundle was curated by us, deliberately generous (it covers PostgreSQL concurrency and rounding) so the alternative competes at its best.
- The agent loop is minimal: each call gets the task, the arm's context, the current files and the last feedback; the model cannot run commands. Results apply to this loop, not to every coding agent.
- `of-code` exists only for Next.js. On the other stacks OpenFabric contributes the spec and tests, not code: the layer that has to work on any stack.
- Versions are not fully pinned (Laravel via `laravel/laravel:^12.0`, minor-version image tags). Compare cells run on the same machine in the same days.
- If the model server reports no token usage, tokens are estimated as characters / 4 and the report says so.

## Native mode

For harness development without Docker. Needs a local PostgreSQL and each stack's toolchain; Laravel has no native mode. The app binds host port 8080. Native runs do not replace Docker validation.

```bash
node src/cli.mjs validate-gold --runtime native --stacks nextjs,django --pg-admin-url postgres://postgres@127.0.0.1:5432/postgres
```

## Layout

```
task/task.md                 the task, identical for every arm
arms/docs/                   per-stack documentation (docs arm)
arms/openfabric/piece.md     the commerce.checkout piece (tests, of-spec, of-code arms)
arms/openfabric/code/nextjs  the piece as installable code (of-code arm)
stacks/<stack>/skeleton      the starting project
stacks/<stack>/gold          the reference implementation (validate-gold and selftest only)
stacks/<stack>/stack.json    how to build, start and show the project
suites/                      smoke, public and hidden tests (the judge)
src/                         the harness; src/psp.mjs is the mock payment provider
controls/                    controls run before an experiment; outside the experiment hash
```

In Docker each attempt starts three containers (PostgreSQL, the mock payment provider and the app) and removes them, including the app image, when it ends. Ctrl+C cleans up open containers and databases before exiting.

License: Apache 2.0 (see [LICENSE](../LICENSE)).
