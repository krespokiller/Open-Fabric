# OpenFabric: instructions for coding agents

Read [`docs/README.md`](docs/README.md) first, then [`docs/method.md`](docs/method.md). The method is binding: no experiment runs without its controls, and no claim goes beyond the scope of its verdict.

Documentation is in English. The root README and the bench README also have a Spanish version (`README.es.md`); keep both in step. `docs/context.md` is the archived Spanish record: do not update it.

## What this repo is right now

A research repo. The purpose: test whether an AI agent builds correct software more cheaply by assembling verified pieces than by writing from scratch. The research is the means; the end is a decision about what to build, taken with the decision map in [`docs/decisions.md`](docs/decisions.md).

There is no product code. Do not write any until a gate in the decision map is met.

| Folder | Holds |
| --- | --- |
| `docs/` | Vision, method, model, thesis registry, decisions, roadmap, instrument architecture |
| `experiments/` | One record per experiment: design, decision rule, data, verdict |
| `research/` | Literature and competitor studies |
| `bench/` | The instrument: task, arms, stacks, suites, harness. Plain Node 22, no npm dependencies |
| `analysis/` | The statistics: decision rule, simulator, analysis of `runs.csv`. Kept outside `bench/` so the frozen harness hash never changes with the analysis |

## bench/ in one paragraph

Every arm gets the same task (`bench/task/task.md`, a checkout service) in one of four stacks (`bench/stacks/{nextjs,django,spring,laravel}`). The full-task arms (`bare`, `docs`, `tests`, `of-spec`, `of-code`) build the service from the skeleton. The kit arms (`kit-bare`, `kit-tests`) install the reference service and let the model write one slot (one business rule) per run; they exist for Next.js and Django. A run is a loop of model calls with build and test feedback. At the end, the hidden suite `bench/suites/hidden.mjs` (23 black-box HTTP tests) and `bench/suites/hidden2.mjs` (26 tests, written independently from `task.md` only) judge it. Since 2026-11-18 both hidden suites also judge every attempt that builds and starts, and the model never sees that result. Since 2026-12-22 the model can also be a coding agent (Claude Code, Codex): the arms `workshop`, `checklist`, `line`, `workshop-gauge` and `line-gauge`, and the tasks `extended`, `brief`, `booking`, `giftcards` and `dispatch`. See [`docs/architecture.md`](docs/architecture.md).

## Commands

```bash
# from bench/
node src/cli.mjs validate-gold --stacks nextjs,django   # references must pass 61/61 per stack (Docker)
node src/cli.mjs selftest --stacks nextjs,django        # whole loop with a fake model, no tokens
node --test "test/*.test.mjs"                           # unit tests of the harness and the controls (202 on 2026-12-22; check `fail 0`, not the number), no Docker, no model
node src/cli.mjs run --model <name> --stacks nextjs,django --runs 3 --budget 6
node src/cli.mjs run --solver claude-code --model haiku --task brief --arms workshop,checklist,line --stacks nextjs --budget 1 \
  --runtime native --pg-admin-url postgres://... --max-cost-usd 3   # a coding agent. It costs money: only with the owner's go-ahead
node src/cli.mjs report results/<dir>

# from the repository root
node --test analysis/                                   # statistics tests
node analysis/cli.mjs help                              # design tables and runs.csv analysis
```

For harness work without Docker: `--runtime native --pg-admin-url postgres://...` (needs a local PostgreSQL; the app binds port 8080; Laravel has no native mode).

## Rules

- **The hidden suites are the judge.** Never show `bench/suites/hidden.mjs`, `hidden2.mjs`, `hidden3.mjs`, `brief.mjs`, `booking.mjs`, `giftcards.mjs`, `dispatch.mjs` or `bench/controls/hazards2.mjs`, or their values, to a model under test, and never put their contents in any arm's context, including examples inside a piece.
- **Follow the loop in `docs/method.md`**: thesis, design, controls, exploratory campaign, preregistration, confirmatory campaign, report, decision. Record every experiment under `experiments/` from `experiments/TEMPLATE.md`, and update `docs/theses.md` and `docs/roadmap.md` after each report.
- **Publish every result**, whether it helps the idea or not. Never edit a report to improve a verdict; append dated corrections.
- **After changing anything in `bench/stacks/`**, run `validate-gold` for that stack; the reference must stay at 61/61.
- **After changing anything in `bench/src/` or `bench/suites/`**, run the selftest and the unit tests.
- **After changing anything in `bench/arms/`**, run the unit tests. They include the leak check (`bench/test/arms-leak.test.mjs`), which fails if an amount asserted by a hidden suite appears in any file under `bench/arms/`.
- **After changing anything in `analysis/`**, run its tests.
- **Do not change experiment files during or after a campaign you intend to compare.** The harness hashes `task/`, `arms/`, `suites/`, `src/` and `stacks/`, which includes the references in `stacks/*/gold` that the kit arms install, and refuses to resume when the hash changes. New changes mean a new results directory. Results directories created before the references entered the hash (2026-11-18) refuse to resume.
- **Launch a long campaign in a terminal window of its own, never as a background command of an assistant session.** The session stops its idle background commands when about a quarter of the memory is free, and a loaded model keeps the machine there: it stopped the campaign of E04 twice and the campaign of E14 twice. From PowerShell: `Start-Process powershell -WorkingDirectory <repo>\bench -ArgumentList "-NoExit","-Command","node controls/campaign.mjs --log results/<dir>.launcher.log -- node src/cli.mjs run ..."`. Keep the default threshold of the launcher (5.5 GB) unless a measurement says otherwise, and resume a stopped campaign with the same command and directory.
- **An assistant reads only the `Summary` lines of `validate-gold`.** The rest of its output can print descriptions of hidden tests. Filter the output before it reaches the context: print the block that starts at the line `Summary:` (`sed -n '/^Summary:/,$p'`), never a search for the word, which also matches test descriptions.
- **Keep the arms comparable.** If you add context to one arm, check that the change is the intended treatment and not an accidental advantage.
- **Say who decided what.** A criterion or a decision proposed by an assistant is recorded as proposed until the owner confirms it.
- `bench/results/` is gitignored. The data behind each record (`runs.csv`, the harness report) is copied next to the record after a scan for local paths and hidden-test names.
- No usernames, emails, absolute local paths or hostnames in anything committed.
- Work lands on `main` with conventional commits and is pushed as it lands.

## Known gaps

The open problems of the instrument and their proposed fixes are listed under "Scaling gaps" in [`docs/architecture.md`](docs/architecture.md) and under "Now" in [`docs/roadmap.md`](docs/roadmap.md).
