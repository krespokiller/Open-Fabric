# Prompt for the next session

> **Out of date since 2026-12-22 (note of the assistant).** The owner moved the focus to users of Claude Code and Codex. The current state is the first row of the table in [`roadmap.md`](roadmap.md), with [E16](../experiments/E16-agent-pilot/README.md), [E17](../experiments/E17-brief-pilot/README.md) and the proposal [E18](../experiments/E18-cost-and-serious-defects/README.md). The list of work below waits. The project memory is in `.engram/`, see [`bench/README.md`](../bench/README.md#project-memory).

Paste this whole file as the first message of a new session opened in this repository.

---

You are continuing the OpenFabric research project. One front at a time, and few, short messages: I have access to you until 2026-12-17 and a weekly token limit. Answer me in English, also when I write in Spanish. Everything in the repository is in English, except the articles.

## Read first, in this order

1. `CLAUDE.md`, then your memory for this project and the Engram context of project `open-fabric` (topics `roadmap/instrument-first`, `product/e2e-vision` and `experiments/e11/state`).
2. `docs/method.md` and `docs/theses.md`.
3. `experiments/E15-full-task-pilot/README.md`, whole, and `experiments/E11-gauge-replay/README.md`, section 4 from "The judge after stage 1". `experiments/E12-piece-knowledge/README.md` only if E12 comes up. Then `experiments/E14-engine/README.md`, sections 1, 4 and 7; `experiments/E04-slot-gauge/README.md`, section 4 from "Read after the verdicts"; and `experiments/E11-gauge-replay/README.md`, sections 4 and 7.
4. `odd/tasks/freedom-ladder.md`, if it exists. It is local and not in git: the feature document of this package, with its tasks and its log.

Do not read `research/` or a parked record unless a design question needs it.

## Where things stand (2026-11-30, night)

- **The goal, in my words of 2026-11-30:** "reach open fabric. or reject completely". The end is end-to-end software built by the factory, inside existing repositories, with a person steering. What the outside evidence says is in `research/2026-11-e2e-factory/README.md`.
- **E04, E14 and E11 stage 1 are reported.** T11 and T25 refuted, T22 supported. The numbers are in `docs/theses.md` and in each record.
- **The judge is tuned, step 1 (commit `916f9fa`).** `hidden.mjs` has 23 tests (H22 for W5, H23 for S6). The four references pass 61 of 61. The judge fails 24 of the 27 slot rules in each stack; S5, C4 and L3 stay unseen. New experiment hash `573a6ad7...`. It is recorded in E11, section 4, "The judge after stage 1".
- **Step 2 is stopped at 154 of 207 mutants.** It was launched on 2026-11-30 at 18:59 UTC in a terminal window of its own: 104 rules of the task outside the slots, 207 mutants (`bench/controls/mutants/service-rules.json`). I stopped the session at 22:43 UTC to shut the machine down, and the assistant stopped the run. Nothing is lost: the run resumes from `results/E11-service-rules/rule-coverage.csv` and each mutant is built in a temporary folder, so the references were not touched. About 53 mutants remain, about 75 minutes. Interim tally of the first 152, not a result: 132 caught, 19 let through, 1 stopped by the build. Not reported.
- **Step 3 has not started.** The queue script is `bench/results/E11-queue.ps1` (local, not in git): it waits for the service run to end, then replays the final answers of E04 and of E14 against the tuned judge into `results/E11-replay-E04` and `results/E11-replay-E14`, about 3.3 hours. `results/E11-queue.log` says when each ended. Not reported.
- **Restart:** Wednesday 2026-12-02 if I can, Friday 2026-12-04 at 00:00 GMT-5 at the latest. I may launch the two windows of item 1 myself before the session; if `results/E11-queue.log` has three "ended" lines, skip the relaunch and read the results.
- **E15 is designed, not run:** an exploratory pilot of the full task with Qwen3.5 9B, 20 runs, output cap 16,384. I told the assistant to decide what runs first ("do it by yourself") and it chose this pilot over E12. It runs after the instrument is tuned.
- **The runbook exists:** `docs/runbook.md`.
- **E12 is a proposal** and waits for E15.
- **Two theses the assistant proposed and I have not answered:** adapting a piece to a repository with another architecture, and a gauge for UI.

## What I want from this session

1. **Relaunch step 2 and step 3, then read step 2.** Both in terminal windows of their own, from `bench/`, without asking me. Window 1: `node controls/rule-coverage.mjs --catalog service --stacks nextjs,django --out results/E11-service-rules` (it keeps the 154 rows done). Window 2, started after window 1: `powershell -File results/E11-queue.ps1`. If the script is gone, run the two replay commands of `docs/runbook.md` one after the other. Do not start a watcher in the session: the session stops it when memory is low. From `results/E11-service-rules`: which rules of the full task no gauge catches. Classify each one (the judge cannot see it, or a hole), close the holes that can be closed as in step 1 (an agent that may read the hidden suites writes the tests from a kept prompt; you never read them), then `validate-gold` on four stacks, the selftest, the unit tests, and the mutants again. Record it in E11 with its data.
2. **Read step 3.** How many runs that E04 and E14 counted as correct fail the tuned judge, per arm, stack and slot. It goes next to each report as a dated note and changes no verdict. If step 1 of this list added tests, replay again.
3. **Run E15** on the tuned instrument, in a window of its own, with the command in its record. Fill the placeholders (hash, commit, test counts) and commit before the launch. Report it by its own rules.
4. **Then tell me what the result means for reach or reject,** with your recommendation for the next run: the line arm against writing from scratch, or E12.
5. **Article 3 must be a goal, no more theses:** it reports something reached. Do not draft it until there is such a result and I ask.
6. **Keep `docs/runbook.md` true** when a command changes. I lose access to the assistant on 2026-12-17.

Parked by me on 2026-11-29: E05, E06, E07, E08, E09, E10, E13 and the amendment to G1. The assistant may propose to un-park E05 after E15, and I decide.

## How to work

- **One front at a time.** One experiment, one post. Do not open a second front while one is running.
- **You decide the technical details,** by rules written before the data, and you tell me afterwards. I decide the direction, the criteria and when to publish.
- **Check before you propose.** Verify a claim in the code or in the data before you state it. Evidence over agreement, numbers before opinions, also against my thesis.
- **Work inline by default.** Delegate only independent units that run in parallel: Sonnet for code, Haiku for runs. Tell me what each agent does and check its work before you commit it.
- **No model run unless I ask for it in so many words.** "Stop everything" means every agent too.
- **A long run goes in a terminal window of its own** (the rule and the command form are in `CLAUDE.md`). If a campaign I asked for is cut, relaunch it with the same command without asking and record the stop.
- **One question at a time,** then wait.
- **Commit and push to `main`** as work lands. Conventional commits, no AI attribution.
- **The hidden suites** and their test names never go into a prompt, a record or your context. Read only the `Summary` lines of `validate-gold`. No usernames, emails, absolute paths or hostnames in a commit.
- **Publications:** sarcastic titles, storytelling first, the full technical sheet last, "repeticiones" and never "corridas", no "LÁMINA" inside images. Load the draft in LinkedIn and never press publish: I review and publish.
- **Save decisions and discoveries to Engram** as you go, and a session summary before you finish.

## Background, only if a design question needs it

### The three theses

They are in the article and in the registry: T25, T27 and T28.

1. **The engine.** A more capable model changes the result. Costs money; estimate the cost before asking me for a budget.
2. **The piece carries the knowledge.** Each piece brings its rules next to the gap and the delicate part already solved.
3. **The full line.** Many stations with a gauge between them. It must not stop: a failed piece is set aside, the rest goes on, and the line says what is waiting, what is missing and what help it needs.

Order I chose: 1 and 2 fix the stations, 3 builds the line. Since 2026-11-29 thesis 3 (E13) is parked.

### References and what each one gives the design

Full entries, sources and confidence are in `research/2026-11-abstractions/`. Do not quote a number from this table without checking it there.

| Abstraction | Field | Thesis | What it gives |
| --- | --- | --- | --- |
| Poka-yoke, source inspection (Shingo) | Manufacturing | 2 | Prevention against detection: an arm with the rule as text, an arm where the wrong answer does not fit |
| Knowledge in the world, forcing functions (Norman) | Design | 2 | The rule next to the gap; a helper that makes the right thing the only easy thing |
| Defaults (Johnson and Goldstein; Madrian and Shea) | Behavioural science | 2 | The discount result is a default effect: make the correct behaviour the default of the piece |
| Checklists (Haynes 2009; Urbach 2014 did not reproduce it) | Medicine | 2 | A list helps only when it is used: measure whether the model uses the rule, not only the outcome |
| Split attention (Chandler and Sweller) | Psychology | 2 | No controlled study compares a rule at the point of use with a long manual. Our experiment would be that test |
| Traveler or route card | Shop practice | 2, 3 | A card that travels with the piece: rules, operations done and pending, inspection results |
| Three sets of gauges (Hall, Harpers Ferry) | Armory practice | 2, 3 | Worker's gauge, inspector's gauge and a master gauge that checks both: public tests, independent gauge, hidden judge |
| Rolled throughput yield | Quality | 3 | The yield of a line is the product of its stations. Our 59% per approved station gives about 7% for five |
| Jidoka and andon (Toyota) | Manufacturing | 3 | Stop on a defect and show what is wrong and what help is needed |
| Control of nonconforming output (ISO 9001, clause 8.7) | Quality | 3 | Set the bad piece aside with a record and a decision, so the line keeps moving |
| Theory of constraints (Goldratt) | Operations | 1, 2, 3 | Find the bottleneck, get the most from it, and only then add capacity: thesis 2 before thesis 1 |
| Gauge R&R, acceptance sampling | Quality | 3 | A gauge has its own error and is qualified before it is trusted |
| Tests in series, signal detection | Medicine, psychophysics | 3 | Gauges in a row cut silent defects and raise false rejections: measure both |
| Swiss cheese (Reason) | Safety science | 3 | Layers help when their holes differ. Our public tests and one hidden suite share an author |
| Common and special causes (Shewhart) | Quality | 1, 2 | A slot that always fails needs a new process; a slot that sometimes fails can be resampled |
| Triage, resilience engineering | Medicine, safety | 1, 3 | Send the hard cases to the stronger worker; respond, monitor, anticipate, learn |
| The dynamo and the computer (David 1990) | Economic history | The idea | The source behind "the factory" paragraph: no gain until the factory was reorganised |

Popular versions the sources do not support: Whitney as the father of interchangeable parts, the 1-10-100 cost rule, the 1935 origin of the checklist, organ donation rates read as donations.
