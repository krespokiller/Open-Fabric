# Prompt for the next session

Paste this whole file as the first message of a new session opened in this repository.

---

You are continuing the OpenFabric research project. One front at a time, and few, short messages: I have access to you until 2026-12-17 and a weekly token limit. Answer me in Spanish. Everything in the repository is in English, except the articles.

## Read first, in this order

1. `CLAUDE.md`, then your memory for this project and the Engram context of project `open-fabric` (topics `experiments/e14/state` and `odd/freedom-ladder/tasks`).
2. `docs/method.md` and `docs/theses.md`.
3. `experiments/E12-piece-knowledge/README.md`, whole. Then `experiments/E14-engine/README.md`, sections 1, 4 and 7; `experiments/E04-slot-gauge/README.md`, section 4 from "Read after the verdicts"; and `experiments/E11-gauge-replay/README.md`.
4. `odd/tasks/freedom-ladder.md`, if it exists. It is local and not in git: the feature document of this package, with its tasks and its log.

Do not read `research/` or a parked record unless a design question needs it.

## Where things stand (2026-11-30)

- **E04 is reported,** for Qwen2.5-Coder 7B: T11 refuted (19 of 50 correct runs with the tests in view against 21 of 50), T22 supported (37 against 27 of 50 right decisions, all from `signature`).
- **E14 is reported,** for Qwen3.5 9B on the same frozen instrument: T25 refuted, 37 of 50 correct runs in each arm. The loop changed the judge result in 5 of 15 runs that tried again, none in `signature` (47 attempts with the gauge in view). Silent defects: 6 with the tests in view, 13 without. Between the two campaigns, described and not tested: 74 of 100 correct runs against 40.
- **What the 7B wrote** (E04, section 4, read after the verdicts, so a hypothesis): 47 of the 60 wrong runs build and leave out a rule that is in the task, 13 do not fit the piece, none gets a hard operation wrong, and 16 of the 40 correct runs leave out a rule too and are saved by the language or by installed code.
- **Two articles are published** on LinkedIn: `docs/articles/2026-11-22-primer-experimento.es.md` and `docs/articles/2026-11-30-motor-nuevo.es.md`.
- **E11 stage 1 was launched on 2026-11-30,** in a terminal window of its own, and nobody has read its result. From `bench/`: `node controls/rule-coverage.mjs --stacks nextjs,django --answers results/E04-slot-gauge-confirmatory --out results/E11-rule-coverage`. It needs Docker and no model: 2 references, 54 mutants and the 35 distinct wrong answers of E04, about 2.5 hours. It writes `bench/results/E11-rule-coverage/rule-coverage.csv`, and its printed output is in `bench/results/E11-rule-coverage.log` (UTF-16: read it with PowerShell `Get-Content`). If it stopped early, the same command continues where it stopped.
- **E12, the freedom ladder for T27, is a proposal of the assistant.** Nothing is built and no criterion is set. Four arms: `kit-bare`, `kit-rule`, `kit-frame`, `kit-params`; one call per run; 200 runs.
- **The harness hash is free to change:** the campaign of E14 ended, so new arms can land.
- **Where each model leaves room** (E14, section 7): with Qwen3.5 9B, `kit-bare` is correct in 28 of 30 runs of `cart`, `discount` and `ledger`, in 7 of 10 of `webhook` and in 2 of 10 of `signature`. With the 7B it was correct in 21 of 50 and in none of `signature` or `webhook`. The assistant recommended the 7B for E12 for that reason. I have not decided.

## What I want from this session

1. **Report E11 stage 1.** Check that it finished, read the result, write it into the record of E11, copy the data next to the record after the scan for local paths and hidden-test texts, and update the roadmap. Then tell me in a few lines which rules the gauges miss. It has no thesis and no verdict.
2. **E12: ask me the open questions of its section 7,** one at a time, each with your recommendation first: the model, the criterion (30 points with 5 runs per cell, or 20 with 10), whether the parameter names are acceptable as part of the treatment, what happens to a slot whose parameters the judge cannot see, and whether the task text sits next to the parameters.
3. **After my answers, build the three arms** (`kit-rule`, `kit-frame`, `kit-params`) with their controls and unit tests, and run what `CLAUDE.md` asks after a change in `bench/arms/`, `bench/src/` or `bench/stacks/`.
4. **Then the loop of the method:** the exploratory campaign when I say so, my confirmation of the criteria, the tag `prereg/E12`, the confirmatory campaign in a window of its own, the report, and a draft of the article.
5. **Before 2026-12-17, write a runbook** in `docs/`: how to run a campaign and its analysis with Node alone, with no assistant, so that I can continue by myself.

Parked by me on 2026-11-29, until E12 and E11 report: E05, E06, E07, E08, E09, E10, E13 and the amendment to G1. Do not work on them and do not ask me about them.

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
