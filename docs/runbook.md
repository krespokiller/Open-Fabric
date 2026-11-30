# Runbook: run a campaign and its analysis alone

This is how to run an experiment from start to report with Node and Docker only, with no AI assistant. It was written on 2026-11-30, for the day the assistant is gone. It assumes you know the idea of the project and have never typed these commands.

Every command below was checked against the code or its help output on 2026-11-30. A line that says "not verified" was not. Replace `<repo>` with the folder of your checkout. Replace `<dir>` with a results folder name, and `E<nn>` with the experiment number.

Run the commands from `<repo>/bench` unless the text says "from the repository root". The shell is PowerShell on Windows.

## 1. What you need installed

| Need | Check | What a good answer looks like |
| --- | --- | --- |
| Node 22 or newer | `node --version` | `v22.x` or higher. `bench/package.json` requires `>=22`. No `npm install` is needed: the harness has no dependencies |
| Docker Desktop | `docker --version` and `docker info` | Both answer, the daemon is running. Standard Docker commands, not run here |
| Docker Compose | `docker compose version` | Answers. Every attempt starts a Compose project. Standard command, not run here |
| Docker Model Runner, with host-side TCP on port 12434 | Docker Desktop, Settings, AI | Enabled. The default `--base-url` of the harness is `http://localhost:12434/engines/v1` |
| The model | `docker model list` | Lists the exact name used in the record. This command is named in the harness error for a missing `--model` |
| The model's context size | `docker model configure --context-size 32768 <model>` | No output needed. E14 had to set it: with the default of 262,144 the 9B model did not load ("not enough GPU memory to load the model"). The harness does not compare this setting on resume, so set it again after a reboot (E14, sections 3 and 5) |
| Free memory | `node -e "console.log((require('os').freemem()/2**30).toFixed(2),'GB free')"` | The launcher reads memory the same way. With the model unloaded, E14 saw 8.77 GB free and 3.99 GB with it loaded |
| Free disk | `Get-PSDrive -Name C` (column Free) | Not verified how much a campaign needs. Docker running out of disk is an environment error: the run is not counted and is retried on resume (bench README) |

Pull the model once, with the exact name from the record of the experiment (the 7B of E04 and the 9B of E14 are named there):

```powershell
docker model pull <model name from the record>
docker model configure --context-size 32768 <model name from the record>
```

Facts about this machine, from the records: one 8 GB GPU, 16 GB of memory. The 7B model server held about 6 GB of memory and a Next.js build inside Docker needs 1 to 1.5 GB more (E04, section 5). A split GGUF file fails to load with `invalid split file name`; use a single-file GGUF (bench README).

To see that the model server answers, `curl.exe http://localhost:12434/engines/v1/models` should list models. Not verified.

## 2. Before any campaign: the checks with no model

Run these when you change the instrument, and `validate-gold` once on the day of a campaign. None calls a model and none spends a token.

| Check | Command | Duration | A pass looks like |
| --- | --- | --- | --- |
| Unit tests of the harness and the controls | `node --test "test/*.test.mjs"` (from `bench/`) | About 8 seconds. 187 tests on 2026-11-30 | `# pass 187`, `# fail 0`. The count grows: read `fail 0`, not the number |
| Statistics tests | `node --test analysis/` (from the repository root) | About 7 seconds. 220 tests on 2026-11-30 | `# fail 0` |
| `validate-gold`: the reference must pass the judge | `node src/cli.mjs validate-gold` | About 12 minutes for the four stacks on 2026-11-30 (Docker) | Every stack `OK` and `61/61`: 4 smoke, 8 public, 23 `hidden`, 26 `hidden2` tests. Exit code 0 |
| `selftest`: the whole loop with a fake model | `node src/cli.mjs selftest --stacks nextjs,django` | About 33 minutes on 2026-11-30. Not verified which stacks that covered | Exit code 0. A line starting `!! selftest:` is a problem |

`validate-gold` takes `--stacks a,b` to check fewer stacks. Stacks that exist: `nextjs`, `django`, `spring`, `laravel`.

**What to read in the `validate-gold` output.** You may read all of it. An assistant must read only the block after the line `Summary:`, because the lines above it can print descriptions of hidden tests. To print only that block in PowerShell:

```powershell
node src/cli.mjs validate-gold --stacks nextjs,django | Tee-Object results\gold-run.log | Out-Null
$t = Get-Content results\gold-run.log; $t[[array]::IndexOf($t,'Summary:')..($t.Count-1)]
```

The summary is one line per stack: `OK   nextjs 61/61`. Any `FAIL` line names the failed test IDs.

Rules for which check to run after a change (CLAUDE.md):

| You changed | Run |
| --- | --- |
| `bench/stacks/` | `validate-gold` for that stack. The reference must stay at 61/61 |
| `bench/src/` or `bench/suites/` | `selftest` and the unit tests |
| `bench/arms/` | The unit tests. They include the leak check that fails if a hidden-suite amount appears in any arm file |
| `analysis/` | `node --test analysis/` |

## 3. The method in ten lines

The binding text is [`method.md`](method.md). Do not skip a step.

1. State the thesis in `docs/theses.md`, with one primary comparison and what would refute it.
2. Design the experiment: arms, stacks, slots, model, metric, runs per cell.
3. Run the controls with no model (section 7): they show the experiment can fail and cannot pass by construction.
4. Run a small exploratory campaign (at least 5 runs per arm). Read floor, ceiling, the transcripts and minutes per run.
5. Write the decision rule and the plan (section 6 shows how to size it). The owner confirms the criteria in writing in the record.
6. Make sure the working tree is clean, commit the record, and tag that commit `prereg/E<nn>`.
7. Run the confirmatory campaign in a results folder used only for it (section 4).
8. Audit the runs, then look at the data once, at the planned look (section 6).
9. Write the report from the template, whatever the verdict (section 8).
10. Update the registry and the roadmap, and pick the next thesis.

Exploratory runs are reported and never added to the confirmatory data.

## 4. Launch a campaign

Launch in a terminal window of its own, with the launcher `controls/campaign.mjs`. A long campaign run as a background command of another tool was stopped by that tool four times (E04 twice, E14 twice). The launcher also watches memory.

**The command.** Copy the launch command written in the preregistered record, and wrap it. From PowerShell:

```powershell
Start-Process powershell -WorkingDirectory <repo>\bench -ArgumentList "-NoExit","-Command","node controls/campaign.mjs --log results/<dir>.launcher.log -- node src/cli.mjs run --model <model> --base-url http://localhost:12434/engines/v1 --stacks nextjs,django --arms kit-bare,kit-tests --slots discount,cart,signature,webhook,ledger --runs 5 --budget 6 --out results/<dir>"
```

This is the form of E14 (100 runs). Keep the window open until the campaign ends. The part after `--` is the harness command; the part before it belongs to the launcher.

Harness flags (`node src/cli.mjs --help`): `--model` is required; `--stacks`, `--arms`, `--slots`, `--runs`, `--budget`, `--temperature` (default 0.2), `--max-tokens` (default 8192), `--base-url`, `--runtime`, `--out`, `--label`. `--runs` defaults to 5 and `--budget` to 8. Use a new `--out` for every campaign.

**Launcher flags** (`node controls/campaign.mjs` with no arguments prints the usage): `--free-gb` (default 5.5), `--poll-seconds` (20), `--process` (`com.docker.llama-server`), `--log <file>`, `--ignore-parent` (turns off the check of the launcher's own parent, for a detached launch).

**What the memory threshold does.** Every 20 seconds the launcher reads free memory. Under the threshold, it asks Windows to release the idle pages of the model server (`EmptyWorkingSet`). If the next poll is still low, it drops the file cache of the Docker virtual machine. It never kills or restarts anything but its own child, and only when the launcher itself is stopped. On other systems it only polls.

Keep the default of 5.5 GB. E14 lowered it to 2 GB, the campaign stopped, and the record says the drops that looked useless were holding the margin (E14, section 5).

**Where the log goes.** The `--log` file receives the launcher's `[campaign]` lines and also everything the harness prints. The harness writes its own files to `bench/results/<dir>/`: `meta.json`, `runs/<stack>__<arm>__<n>/` per run, and `report.md` and `runs.csv` when it ends, also after an error. `bench/results/` is not in git.

**How to tell it is alive.** Any of these:

```powershell
Get-Content results\<dir>.launcher.log -Tail 20
(Get-ChildItem results\<dir>\runs -Directory | Where-Object { Test-Path (Join-Path $_.FullName 'metrics.json') }).Count
```

- The harness prints `[stack / arm / run r/n]` for each run and `=> hidden ...` when one ends. A run takes minutes: 2.2 minutes in E04, 5.3 in E14.
- The launcher prints a `poll=... quiet free=...` line every 10 quiet polls, and one line per poll when memory is low.
- The second command counts finished runs (a run is finished when its `metrics.json` exists). Compare with the total: stacks times arms times slots times runs (100 in E14).

**How to stop it cleanly.** Press Ctrl+C in its window. The launcher stops the harness and its whole process tree and exits 130. The harness then removes the open containers and databases. Afterwards `docker ps` should show no leftover project.

Do not kill only the launcher from Task Manager. In E04 the launcher died and the campaign process kept going without Docker, recording fake runs (section 5). From the code, the launcher protects against its parent window closing, not against being killed itself. Not tested.

## 5. When it stops

**See why.** Read the last lines of the window or of the launcher log.

| Last line | Meaning |
| --- | --- |
| `[campaign] ... summary: ... exit code 0` | The harness finished. Go to section 6 |
| `exit code 1` and `Error: ...` | The harness stopped on an error. Read the message |
| `exit code 2` | Bad launcher arguments (usage line on screen) |
| `exit code 127` | The launcher could not start the command |
| `exit code 130`, `143` or `129`, `stopped by the launcher` | Ctrl+C, a terminate signal, or the parent window was lost |
| `!! ... error, run not counted (it will be retried on resume)` | An environment error (model server down, Docker out of disk, clock skew). That run has an `error.json` and is retried on resume |
| `N run(s) hit environment errors` | Fix the cause, then resume |

A context overflow or a configuration error stops the whole matrix with a clear message and does not count the run.

**Resume.** Run the same command again, with the same `--out`. Finished runs print `skip ... (already done)`. A run without `metrics.json` is repeated, with the same seeds (every call is seeded from the run and attempt number). Before resuming: free memory, the model loaded with its context size, and `docker ps` empty.

**When the harness refuses.** It prints:

```
refusing to resume <dir>: these settings differ from the original run: <list>. Use a new --out directory.
```

The list names fields among `model`, `baseUrl`, `temperature`, `maxTokens`, `budget`, `runtime`, `slots`, `kitArms`, `experimentHash`.

- Any field except `experimentHash`: your command differs from the first launch. Copy the first launch command from the record or from the start of the launcher log (`start command="..."`) and run that.
- `experimentHash`: a file in `task/`, `arms/`, `suites/`, `src/` or `stacks/` changed. Find it with `git status` and, from the repository root, `git diff prereg/E<nn> -- bench/task bench/arms bench/suites bench/src bench/stacks` (E14 used this check; it must print nothing). Undo the change and resume. If the change was wanted, it is a new experiment with a new number and a new `--out`. Never edit `meta.json` to get past the refusal.
- Results folders created before 2026-11-18 refuse to resume, because the references entered the hash that day.

To print the hash now (a one-liner, not a documented command; from `bench/`):

```powershell
node --input-type=module -e "import('./src/judge.mjs').then(m=>console.log(m.experimentHash()))"
```

On 2026-11-30 it printed `573a6ad79a99a0809706c76500dff5040d39f1710d919e81e196ecfc64f9089a`. E04 and E14 were frozen at `3b3adef5...`; the judge tuning of 2026-11-30 changed the hash (E11, section 4). Campaigns under the two hashes are never pooled.

**Runs recorded without Docker.** If the launcher or its window died and the harness kept running, runs were recorded with no build. They are recognisable without reading their result: build time under 2 seconds per call. From `bench/`:

```powershell
Import-Csv results\<dir>\runs.csv | Where-Object { [double]$_.build_ms / [double]$_.calls -lt 2000 } | Select-Object stack,arm,run,calls,build_ms
```

On the E14 data it prints nothing, as it should. For each run it prints: stop the process, move that run folder to `results\<dir>-set-aside\` (E04 did this), and resume. The harness repeats it. Keep the moved folders and list them in a `set-aside.csv`.

**What to write in the record, for every stop** (E04 and E14, section 5, are the models):

- The date and time in UTC, how many runs had finished, and what was running.
- The cause, as far as it can be told, and how you know. If you do not know, say so.
- What changed for the rest of the campaign. If nothing, say "the command, the directory and the settings did not change".
- Who decided to resume, and when.
- Which runs were set aside and why, with the file that lists them.
- That nothing was analysed. Do not count or compare results before the planned look.

## 6. After the campaign

**Audit, in this order** (E04 and E14, section 5):

1. Count finished runs: it must equal the plan. The harness `report.md` lists runs not counted.
2. Look for runs recorded without Docker (the `build_ms` check in section 5).
3. Rebuild every run that ended without a build. From `bench/`:

   ```powershell
   node controls/rebuild-audit.mjs --runs results/<dir>/runs --csv <file>.csv
   ```

   It needs Docker and changes no run folder. Each run reads `machine failure` (it builds now, so the failure was the machine's: set the run aside and repeat it) or `model error` (it fails again: keep it). The last line reads `audited N, machine failures M, model errors K, skipped S`. Exit code 0: no machine failure. 1: at least one. 2: bad arguments or an environment error. E14 had no run without a build, so the audit did not run.
4. Check the frozen design. The hash in `results\<dir>\meta.json` (`params.experimentHash`) must equal the one the record names. From the repository root, `git diff prereg/E<nn> HEAD -- bench/task bench/arms bench/suites bench/src bench/stacks` prints nothing.
5. If `report.md` or the analysis warns that the judge disagreed with itself on the same code (`judge_agrees` is 0), stop: the instrument must be checked before the result is used (analysis README).

**The analysis, once.** One look, after all planned runs. From the repository root. Replace the arm names, stacks and slots with those of the record. `<out>` is the data folder of the record. Do not redirect with `>` in Windows PowerShell 5: it writes UTF-16. The numbers `--d-star 30 --looks 5 --z-r 2.05` are the plan "30 points, 5 runs per cell"; the other plans are in the table of [`method.md`](method.md#how-many-runs), and `node analysis/cli.mjs design --d-star 30 --looks 5` prints a plan's `z_R` (about 2.5 minutes for all six plans, `--reps 20000` is faster).

```powershell
node analysis/cli.mjs analyze <runs.csv> --treatment kit-tests --control kit-bare --d-star 30 --looks 5 --z-r 2.05 --stacks nextjs,django --slots discount,cart,signature,webhook,ledger --attempts <attempts.csv> | Out-File -Encoding utf8 <out>\analysis-T<n>.md
node analysis/cli.mjs analyze <runs.csv> --treatment kit-tests --control kit-bare --outcome decision-right --d-star 30 --looks 5 --z-r 2.05 --stacks nextjs,django --slots discount,cart,signature,webhook,ledger --attempts <attempts.csv> | Out-File -Encoding utf8 <out>\analysis-decision-right.md
node analysis/describe.mjs <runs.csv> --attempts <attempts.csv> | Out-File -Encoding utf8 <out>\describe.md
```

From `bench/`, the marks of what the model wrote (no Docker, no model):

```powershell
node controls/answer-marks.mjs --results results/<dir> --csv <file>.csv
```

`--stacks` and `--slots` together make the tool check that every planned cell has its runs. Without them an incomplete block goes unnoticed. The `Verdict:` line of the output holds the verdict and its cause.

**How to read the verdict** ([`method.md`](method.md#the-decision-rule), [`analysis/README.md`](../analysis/README.md)):

| Verdict | It means | It does not mean |
| --- | --- | --- |
| `supported` | The treatment is better: the exact stratified test is at or below its level and the difference is positive in every stack. A difference of d* is not excluded | That the difference reaches d*. Read the estimate and its interval |
| `refuted` | The upper limit of the interval for the difference is below d*, and the stacks do not contradict each other. A difference as large as the claim is excluded | That the treatment does nothing. Near the floor it can mean the task was too hard |
| `undecidable` | The instrument broke (hash, incomplete block, unplanned look), every run failed or every run passed in both arms, or neither rule fired after the last look. The cause is printed | Anything about the claim |

Always report the counts, the estimate and its interval next to the word. A verdict holds only for its scope: stacks, slots, model, task. For the decision-right outcome the tool prints the same words; report it as a number unless the record preregistered it with a verdict (E14 did not).

**What is copied next to the record.** Into `experiments/E<nn>-<slug>/data/` (E14's `data/confirmatory/` is the model): `runs.csv`, `attempts.csv`, `report.md`, the analysis outputs, `describe.md`, `answer-marks.csv`, and when they exist `rebuild-audit.csv` and `set-aside.csv`. Raw workspaces and transcripts stay out of git. Delete from the copied `report.md` the section `## Hidden tests: pass rate per cell`; E04 and E14 did, and say so in the record. Test IDs are fine in a record; test names, values and code are not.

**Scan before copying.** The files you copy must hold no local path, no username and no computer name. From the repository root, on the copied files:

```powershell
$f = Get-ChildItem experiments\E<nn>-<slug>\data -Recurse -File
$f | Select-String -Pattern '[A-Za-z]:[\x5c/][A-Za-z]','/Users/','/home/'
$f | Select-String -SimpleMatch $env:USERNAME,$env:COMPUTERNAME
```

Both must print nothing. On the E14 copy they print nothing. This recipe is not a repository command, and it does not look for hidden-test names: for those, read the copied files yourself and check against the suites, and never show the suites to a model. Not verified as complete.

## 7. The gauge controls with no model

These need Docker and no model. They never print a hidden test ID, name or value. `unfilled-slots` and `rule-coverage` print the harness hash before and after and exit 1 if it moved. Run them from `bench/`. Each `--out` must be a folder under `results/`, not inside a hashed folder. Run again with the same `--out` to continue where one stopped.

| Control | Command | Duration |
| --- | --- | --- |
| Unfilled slots: does an empty slot fail the judge? | `node controls/unfilled-slots.mjs --stacks nextjs,django --out results/<dir>` | 15 to 25 minutes for two stacks and five slots (bench README) |
| Rule coverage of the slots: which gauge notices a missing rule? | `node controls/rule-coverage.mjs --stacks nextjs,django --out results/<dir>` | About 90 to 100 seconds per replay (E11 estimate). With the E04 answers added, 91 replays took 1 h 43 min (E11, section 4) |
| Rule coverage outside the slots: check the catalog | `node controls/rule-coverage.mjs --catalog service --check` | Under 1 second, no Docker. On 2026-11-30: `Checked 104 rules and 220 edits: 0 problems` |
| Rule coverage outside the slots: the run | `node controls/rule-coverage.mjs --catalog service --stacks nextjs,django --out results/<dir>` | Not verified. The catalog has 207 mutants. At the 90 to 100 seconds of E11 that is about 5 to 6 hours (my arithmetic, not a measurement) |
| Replay of campaign answers | `node controls/rule-coverage.mjs --stacks nextjs,django --answers results/<campaign> --answers-scope all-final --no-mutants --out results/<dir>` | Not verified. At most one replay per run of the campaign |

**Exit codes.**

- `unfilled-slots`: 0 every control built, started and failed at least one test in each hidden suite, so no slot is correct by construction. 1 a control passed a hidden suite in full or did not build, the hash moved, or the arguments are wrong. 2 an environment error.
- `rule-coverage`: 0 everything ran. 1 the reference control failed (it runs first, one replay per stack), a replay could not run, the hash moved, or `--check` found a problem. 2 bad arguments or an unreadable `--answers` folder.

**The options of the rule-coverage control.**

| Option | What it does |
| --- | --- |
| `--catalog slots` (default) or `service` | `slots`: one slot file is replaced by a mutant. `service`: exact text edits to files outside the slots; each edit must find its text exactly once or the run stops |
| `--rules S1,W1` | Only these mutants. It does not narrow the answers |
| `--answers <campaign dir>` | Also replay the answers of a kit campaign. It reads `runs.csv` and the transcripts, never `metrics.json` |
| `--answers-scope` | `wrong-first` (default: the first answer of every run not counted correct), `all-first` (the first answer of every run), `all-final` (the answer each run ended on). The last two also write `answer-runs.csv` and count the runs the campaign called correct that the judge now fails |
| `--no-mutants` | Replay the reference and the answers only. Needs `--answers` |

**How to read the output.** `rule-coverage.csv` has one row per replay, with the counts per suite and one outcome per gauge: `caught`, `let through`, or `build stops it`. The three gauges are `basic` (the 4 smoke checks), `public` (the 12 visible checks) and `judge` (both hidden suites). The text block "The judge cannot see it" lists mutants that every gauge let through. The run cannot tell a rule the judge cannot see from a hole in the judge: reading the installed code decides, and the record must say that the classification is a reading (E11, section 4). Each campaign's answers can be replayed against a changed judge to count how many "correct" runs now fail (E11, section 7).

## 8. Write the report

Copy the block in [`experiments/TEMPLATE.md`](../experiments/TEMPLATE.md) into `experiments/E<nn>-<slug>/README.md`. Keep the seven sections in this order, even when one is empty ("Not run yet" or "None"):

1. Verdict per thesis, first.
2. Design as preregistered: tag, commit, hash.
3. Controls and the exploratory campaign.
4. Results per stack, then pooled. Counts before percentages, with the 95% Wilson interval.
5. Deviations from the preregistration: every stop, every set-aside run, every difference between what was fixed and what ran.
6. Limits.
7. What changes: registry, roadmap, next.

Rules (template and method):

- The first paragraph holds the verdict, with its reason. No background first.
- Say who set each criterion and when. A criterion proposed by someone other than you is "proposed" until you confirm it, and the record keeps your confirmation in your own words.
- Never edit a result or a report to improve a verdict. A mistake is corrected by a dated entry under "Corrections".
- After the tag `prereg/E<nn>`, the claim, the metric and the decision rule do not change. A change is a new thesis and a new experiment number. Numbers are never reused.
- Publish every result, whatever it says.
- No usernames, emails, local paths or hostnames. No hidden test names, values or code.

After the report:

1. Add a row to the index in `experiments/README.md` (template).
2. Update the status and verdict of each thesis touched in [`theses.md`](theses.md).
3. Update [`roadmap.md`](roadmap.md): what the result unblocks, what it kills, what runs next.
4. Add the experiment to the table in [`README.md`](README.md) of `docs/`.
5. Check the decision map in [`decisions.md`](decisions.md): it says which verdicts justify building what.

## 9. Troubleshooting

| Symptom | Likely cause | What to do |
| --- | --- | --- |
| The campaign stops, the launcher log shows low free memory | The model server holds about 6 GB and builds need more. The launcher cannot always hold free memory up: with the 9B model it stayed near 4 GB (E14, section 5) | Close other programs, resume with the same command. Keep 5.5 GB as the threshold (E04 and E14, section 5) |
| Runs finish in a few seconds with no build, 6 calls each | The harness kept running after the launcher died and Docker was never started (E04, section 5, second stop) | Stop the process, check build time per call (section 5), set those runs aside, resume |
| A run ended with "docker compose up failed" on its last attempt | A machine failure during a memory shortage (E04, section 5, first stop) | Run `rebuild-audit.mjs` (section 6). If the workspace builds, set the run aside and repeat it |
| A run never built and the audit says `model error` | The model's file does not build, for example it does not export the function the installed code imports (E04, section 5) | Keep it. It counts as wrong |
| `refusing to resume ... settings differ` | Your command or a hashed file differs from the first launch | See section 5 |
| `not enough GPU memory to load the model` | The default context of the runner is too large for the GPU (E14, section 3) | `docker model configure --context-size 32768 <model>` |
| The context overflows: the matrix stops with a clear message | The default context of 4,096 tokens is too small (bench README) | Set the context size as above. The run is not scored as a model failure |
| `invalid split file name` when the model loads | A multi-file GGUF (bench README) | Use a single-file GGUF |
| Some answers have no content | The model reasons first, and the reasoning uses the 8,192 output tokens (E14, section 3: 2 of 29 answers in the exploratory campaign) | Not a harness fault. Follow the rule fixed in the record before the exploratory data; do not change settings after the tag |
| `validate-gold` does not give 61/61, or one stack varies | An unstable judge. The Django reference once failed one hidden test in 5 of 13 judgements (`method.md`, why each rule exists) | Run it again. If it fails again, do not start the campaign. Fix the judge first |
| `validate-gold` prints "The app never reached the payment provider mock" | The app container cannot reach the `psp` service (code, `gold.mjs`) | Check Docker networking and restart Docker Desktop. Not verified further |
| `validate-gold` fails with an environment error | Docker is not running or is out of disk | Start Docker, free disk, run again |
| A control exits 1 and says the hash moved | A hashed file changed during the control | Undo the change and run again |
| The analysis says `undecidable` for an incomplete block | A planned stack and slot has no runs, a cell is outside the plan, or cells have different run counts (analysis README) | Finish or repair the missing cells. Pass `--stacks` and `--slots` so this is checked |
| The analysis refuses a `decision-right` comparison | A run of the two arms has no gauge result (analysis README) | The count is in the message. Do not count it as right or wrong |
| `rebuild-audit` exits 2 | Bad arguments, a missing folder, or a machine problem it cannot classify | Read the message. The folder must contain the run folders |

## 10. What an assistant used to do for you

You now keep these rules by hand.

- **Never show the hidden suites to a model.** Not `bench/suites/hidden.mjs`, not `bench/suites/hidden2.mjs`, not their values, not in a prompt, an arm or an example inside a piece. If a model helps you write code, give it only the task, the reference code of a slot and the output of filtered commands. In E14 six test descriptions of `hidden2` reached an assistant by an unfiltered `validate-gold` tail; keep the filter of section 2.
- **Change nothing in the hashed folders during a campaign.** The hashed folders are `bench/task`, `bench/arms`, `bench/suites`, `bench/src` and `bench/stacks` (references included). `bench/controls/`, `bench/test/`, `analysis/`, `docs/` and `experiments/` are outside the hash. A new change means a new results directory.
- **Launch long campaigns in a terminal window of their own,** with the launcher and its default threshold.
- **Do not edit a report to improve a verdict.** Append dated corrections.
- **Tag before the confirmatory campaign.** `git tag prereg/E<nn>` on the commit that holds the record, with a clean working tree. Pushing it is `git push origin prereg/E<nn>`; whether earlier tags were pushed the same way is not verified. The harness never reads tags: only you and the record connect the tag to the hash.
- **Say who decided what.** Write down each criterion you confirm, with the date.
- **Keep the arms comparable.** Context added to one arm must be the treatment and not an accident.
- **Conventional commits.** Types such as `feat:`, `fix:`, `docs:`, `chore:`, with a scope when useful (`feat(controls): ...`). Work lands on `main` and is pushed as it lands.
- **No usernames, emails, absolute local paths or hostnames** in anything committed. Run the scan of section 6 before every commit of data.
- **Keep the Spanish copies in step.** The root README and the bench README have a `README.es.md`. `docs/context.md` is archived: do not update it.
- **Run the unit tests and `node --test analysis/`** after changing code, and the full suite once before you push.
- **Read the data once.** Do not count or compare results before the planned look. If you did, write what you read and when in section 5 of the record.
