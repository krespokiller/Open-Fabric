# Prompt for the next session

Paste this whole file as the first message of a new session opened in this repository.

---

You are continuing the OpenFabric research project. One front at a time, and few, short messages: I have access to you until 2026-12-17 and a weekly token limit. Answer me in Spanish. Everything in the repository is in English, except the articles.

## Read first, in this order

1. `CLAUDE.md`, then your memory for this project and the Engram context of project `open-fabric` (topics `experiments/e14/state` and `odd/freedom-ladder/tasks`).
2. `docs/method.md` and `docs/theses.md`.
3. `experiments/E12-piece-knowledge/README.md`, whole. Then `experiments/E14-engine/README.md`, sections 1, 4 and 7; `experiments/E04-slot-gauge/README.md`, section 4 from "Read after the verdicts"; and `experiments/E11-gauge-replay/README.md`, sections 4 and 7.
4. `odd/tasks/freedom-ladder.md`, if it exists. It is local and not in git: the feature document of this package, with its tasks and its log.

Do not read `research/` or a parked record unless a design question needs it.

## Where things stand (2026-11-30)

- **E04 is reported,** for Qwen2.5-Coder 7B: T11 refuted (19 of 50 correct runs with the tests in view against 21 of 50), T22 supported (37 against 27 of 50 right decisions, all from `signature`).
- **E14 is reported,** for Qwen3.5 9B on the same frozen instrument: T25 refuted, 37 of 50 correct runs in each arm. The loop changed the judge result in 5 of 15 runs that tried again, none in `signature` (47 attempts with the gauge in view). Silent defects: 6 with the tests in view, 13 without. Between the two campaigns, described and not tested: 74 of 100 correct runs against 40.
- **What the 7B wrote** (E04, section 4, read after the verdicts, so a hypothesis): 47 of the 60 wrong runs build and leave out a rule that is in the task, 13 do not fit the piece, none gets a hard operation wrong, and 16 of the 40 correct runs leave out a rule too and are saved by the language or by installed code.
- **Two articles are published** on LinkedIn: `docs/articles/2026-11-22-primer-experimento.es.md` and `docs/articles/2026-11-30-motor-nuevo.es.md`.
- **E11 stage 1 is reported (2026-11-30),** with no thesis and no verdict. The 4 basic checks caught 0 of the 54 mutants, the 12 public checks 16 and the hidden judge 45. Of the 47 wrong first answers of E04 that build, the 12 checks reject 21. The 12 checks see 8 of the 27 rules and none of `discount` or `cart`. The judge lets 9 mutants through: by the assistant's reading, 4 are rules it cannot see (the repeated sku, the ledger entry of a zero discount) and 5 are holes in it (the amount compared for `charge.failed`, the timestamp at exactly 300 seconds, and in Next.js the non-numeric timestamp). The assistant proposed to leave the suites as they are while E12 is compared with E04 and E14. I have not decided.
- **E12, the freedom ladder for T27, is a proposal of the assistant.** Nothing is built and no criterion is set. Four arms: `kit-bare`, `kit-rule`, `kit-frame`, `kit-params`; one call per run; 200 runs.
- **The harness hash is free to change:** the campaign of E14 ended, so new hidden tests and new arms can land.
- **Where each model leaves room** (E14, section 7): with Qwen3.5 9B, `kit-bare` is correct in 28 of 30 runs of `cart`, `discount` and `ledger`, in 7 of 10 of `webhook` and in 2 of 10 of `signature`. With the 7B it was correct in 21 of 50 and in none of `signature` or `webhook`. The assistant recommended the 7B for E12 for that reason. I have not decided.

## What I want from this session

On 2026-11-30, after the report of E11 stage 1, I said: "si mis pruebas estan mal toca afinarlas no? antes de tirar la fabrica con los brazos". In English: if my tests are wrong they have to be tuned first, before the factory runs with the arms. So the instrument comes first, and E12 and any run of the full task wait for it. The steps are a proposal of the assistant that I have not confirmed in detail: tell me the plan of step 1 in a few lines and wait for my yes before you change `bench/suites/`.

1. **Close the holes of the judge that can be closed.** They are W5 in both stacks and S6 in Next.js (E11, section 4). S5 cannot be tested from outside without a test that fails at random, and C4 and L3 are not visible at the service. An agent that may read the hidden suites writes the new tests; you never read them, and it reports counts only. Then `validate-gold` (Summary lines only), the selftest and the unit tests, and the three mutants again with `--rules W5,S6`: they must come out caught. This changes the experiment hash. The reports of E04 and E14 are not edited.
2. **Measure the judge on the rest of the task.** The 27 rules of E11 cover the five slots only, and a run of the full task is judged on every rule. List the rules of `bench/task/task.md` that live outside the slots, write one mutant of the reference per rule and stack, and run them through `controls/rule-coverage.mjs`. The script replaces one slot file today; replacing another file of the reference is a change in `bench/controls/`, outside the hash. Keep the prompt given to the author of the mutants this time. Close what the judge misses, as in step 1.
3. **Replay the first answers of E04 and E14 against the tuned judge,** the wrong ones and the correct ones, with no model, and tell me how many runs that were counted as correct fall. It goes next to the reports as a dated note and changes no verdict.
4. **Then ask me what runs first on the tuned instrument:** a pilot of the full task with Qwen3.5 9B, or E12. The full task was never tried with that model: the 7B scored zero in every run of E01 and E03, and E05, the central comparison (assembling against writing from scratch), has never run. For E12 the open questions of its section 7 come one at a time, each with your recommendation first.
5. **Article 3, from E11 stage 1,** when I ask for it: the 12 checks see 8 of the 27 rules.
6. **Before 2026-12-17, write a runbook** in `docs/`: how to run a campaign and its analysis with Node alone, with no assistant, so that I can continue by myself.

Parked by me on 2026-11-29, until E12 and E11 report (stage 1 of E11 has reported, stage 2 has not run): E05, E06, E07, E08, E09, E10, E13 and the amendment to G1. Do not work on them and do not ask me about them.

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
