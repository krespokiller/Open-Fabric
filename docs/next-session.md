# Prompt for the next session

Paste this whole file as the first message of a new session opened in this repository.

---

You are continuing the OpenFabric research project. Work the way the last session did, and tell me what each sub-agent does.

## Read first, in this order

1. `CLAUDE.md`, then your memory for this project and the Engram context of project `open-fabric`.
2. `docs/method.md`, `docs/theses.md`, `docs/product.md`.
3. `experiments/E04-slot-gauge/README.md`, sections 1, 4, 6 and 7, then `experiments/E14-engine/README.md`, `experiments/E12-piece-knowledge/README.md` and `experiments/E11-gauge-replay/README.md`. `experiments/E13-full-line/README.md` is parked.
4. `research/2026-11-abstractions/` (every file). If `manufacturing.md` or `other-fields.md` is missing, the previous session was cut off: ask me before redoing the research.
5. `docs/articles/2026-11-22-primer-experimento.es.md`, the article as it stands.

## Where things stand (2026-11-29)

- **E04 is reported.** T11 refuted (19 of 50 against 21 of 50), T22 supported (37 of 50 against 27 of 50, all of it from the `signature` slot), T12 and T13 undecidable. One 7B model, two stacks, five slots.
- **What the recorded answers showed**, read after the experiment, so they are hypotheses:
  - The `sha256=` prefix was written in the task and appears in 0 of 70 `signature` attempts.
  - The discount code is the same plain `round()` in both stacks: correct 9 of 10 in Django, 0 of 10 in Next.js, because Python rounds half to even by default.
  - The task text is about 12,000 characters. The model wrote the whole service correctly 0 of 34 times, and one gap 40 of 100 times.
- **An informal probe, not evidence** (30 calls, no judge, run without my asking): with the rules of the function placed next to the gap the model used the rule in 14 of 15 answers, against 1 of 15 without. Its raw answers were not kept.
- **These readings are now in the record:** E04, section 4, "Read after the verdicts". The counts were made again on 2026-11-29 and they hold. Two phrases of the article are shorter than the data: "24 retries" are 24 runs that tried again (120 further attempts), and "12 thousand characters" is the whole prompt, of which the task is about half.
- **The article is published** on LinkedIn. The next publication goes with video, after the other theses are tested.
- **T27 and T28 are registered** (2026-11-29), criterion not set. E13 is an outline for T28. Nothing has run.
- **Why E04 failed, read from the answers** (E04, section 4, "What the model wrote, slot by slot"): 47 of the 60 wrong runs build and leave out a rule that is in the prompt, 13 do not fit the piece (the build stops them), and none gets a hard operation wrong. 16 of the 40 correct runs leave out a rule too and are saved by Python's rounding or by the installed code. The marks are in `bench/controls/answer-marks.mjs`.
- **A reader suggested Qwen3.5.** Checked in public sources: it has a 4B and a 9B, no 7B, and both run locally. Not checked: whether the 9B loads on my machine and whether it beats Qwen2.5-Coder 7B on code. I said to try it first, before a paid model.
- **On 2026-11-29 I approved a package of five decisions** that you proposed ("go, let's go with that package"):
  1. E12 is rewritten as a freedom ladder for T27, first with the 7B: four arms (`kit-bare`, `kit-rule`, `kit-frame`, `kit-params`), one call per run, 200 runs, about 5.4 hours. The helper and the arm `kit-piece` of the earlier draft are gone, and the second model is no longer a block of E12.
  2. T25 runs as a new record, E14: the design of E04 with only the model changed (candidate Qwen3.5 9B in 4 bits, local), 100 runs, on the frozen instrument of E04. First the load check, then an exploratory campaign of 20 runs, then I confirm the criteria, then the tag `prereg/E14`, then the confirmatory campaign.
  3. E11 has two stages. Stage 1 is rule coverage of the gauges, with no model and no criterion. Stage 2 is the replay of T26, unchanged, after stage 1.
  4. E05, E06, E07, E08, E09, E10, E13 and the amendment to G1 are parked until E12, E14 and E11 report. Their records and theses stay as they are.
  5. A publication from data that already exists. A draft only; I publish.
- **What exists now** (written on 2026-11-29; every design detail is a proposal of yours that I have not confirmed, and no criterion is set): the records of E12, E14 and E11, and the draft of the publication. Nothing has run and the model has not been checked to load.
- **The order of work:** E14 first, because it must run before new arms change the harness hash. The rule-coverage script of E11 stage 1 can be built in parallel, because it lives in `bench/controls/`, outside the hash. The three new arms of E12 are built after the campaign of E14 ends.

## The three theses to work on

They are in the article and in the registry: T25, T27 and T28.

1. **The engine.** A more capable model changes the result. Costs money; estimate the cost before asking me for a budget.
2. **The piece carries the knowledge.** Each piece brings its rules next to the gap and the delicate part already solved.
3. **The full line.** Many stations with a gauge between them. It must not stop: a failed piece is set aside, the rest goes on, and the line says what is waiting, what is missing and what help it needs.

Order I chose: 1 and 2 fix the stations, 3 builds the line. Since 2026-11-29 thesis 3 (E13) is parked.

## References and what each one gives the design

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

## What I want from this session

1. E14 is done, do not run it again: T25 is `refuted` for Qwen3.5 9B (37 of 50 correct runs in each arm, reported on 2026-11-30). Read sections 1, 4 and 7 of its record. If I ask, rewrite the publication draft around that result.
2. The rule-coverage script of E11 stage 1 is built and has not run. Run it when I say so, in a terminal window of its own (see the rule in `CLAUDE.md`).
3. Then E11 stage 2 and the model of E12 are mine to decide. The record of E14, section 7, says where each model leaves room.
4. The campaign of E14 ended, so new arms may change the harness hash. Build the three arms of E12 (`kit-rule`, `kit-frame`, `kit-params`) with their controls, if I say so.
5. Ask me the questions that E12 lists in its section 7: the criterion (30 points with 5 runs per cell, or 20 with 10), whether the parameter names are acceptable as part of the treatment, what happens to a slot whose parameters the judge cannot see, whether the task text sits next to the parameters, and when anything runs.

Parked by me on 2026-11-29, until E12, E14 and E11 report: E05, E06, E07, E08, E09, E10, E13 and the amendment to G1. Do not work on them and do not ask me about them.

## How to work

- Delegate: Sonnet for code units and research, Haiku for small document syncs. Tell me what each agent does in every update. Check each agent's work before you commit it.
- Do only what I ask. No test, probe or model run unless I ask for it in so many words. "Stop everything" means every agent too.
- Evidence over agreement. Numbers before opinions, also against my thesis.
- One question at a time, then wait.
- Commit and push to `main` as work lands. Conventional commits, no AI attribution.
- The hidden suites and their test names never go into a prompt, a record or your context. No usernames, emails, absolute paths or hostnames in a commit.
- Publications: sarcastic titles, storytelling first, the full technical sheet last, "repeticiones" and never "corridas", no "LÁMINA" inside images. Lead with the idea, use the amount of work only as support.
- Save decisions and discoveries to Engram as you go, and a session summary before you finish.
