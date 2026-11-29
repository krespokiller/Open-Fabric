# E13: The full line

**Proposed, an outline only.** E13 asks whether a service built station by station, with a gauge after each station, comes out correct more often than a service asked for whole, and whether the line keeps moving when a station fails. Nothing is designed in detail, nothing is fixed, and it comes after [E12](../E12-piece-knowledge/README.md): the owner's order is the stations first, the line second. **Parked since 2026-11-29**, by the owner's decision, until E12, E14 and [E11](../E11-gauge-replay/README.md) report. Parked means not worked on; this outline and its thesis keep their status.

| Field | Value |
| --- | --- |
| Status | `proposed` |
| Kind | confirmatory, planned |
| Dates | Not run |
| Theses | T28, defined in [`docs/theses.md`](../../docs/theses.md) |
| Research questions | RQ2 Assembly |
| Scope | To decide |
| Tag and hash | None |
| Data | None |

The thesis is the owner's, stated in the article of 2026-11-22. This outline is a proposal of the assistant, written on 2026-11-29 at the owner's request of 2026-11-22 ("then outline the one for thesis 3"). The owner has not confirmed any part of it.

## 1. Verdict per thesis

None yet.

| Thesis | Claim | Primary comparison and criterion | Verdict | Reason |
| --- | --- | --- | --- | --- |
| T28 | A line of many stations with a gauge between them delivers more correct services than asking for the whole service, and it does not stop when a station fails | The service built station by station, with a gauge after each one, against the service asked for whole. Criterion: not set | None yet | Not run. Stated by the owner on 2026-11-22 |

In the owner's words (article of 2026-11-22, translated):

- **What would refute it:** "the line does not deliver more correct services, or the gauges let so much through that the error reaches the end."
- **The condition:** "that it does not stop. If a station fails, the line sets that piece aside, goes on with the rest and says what it is waiting for, what is missing and what help it needs."

## 2. Design as preregistered

Not preregistered. This is a sketch and every item is open.

| Arm | What happens | Why it is there |
| --- | --- | --- |
| `whole` | The model is asked for the whole service, as in the `bare` arm of [E01](../E01-pilot-full-task/README.md) | The control of the thesis |
| `line` | The service is built one station at a time. A gauge decides after each station. A station that fails its gauge is set aside with a record, and the line goes on with the stations that do not depend on it | The treatment of the thesis |
| `all-at-once` | The reference is installed and the model fills every slot in one run, with no gauge between them. It is the `line` arm of the [E05](../E05-line-vs-workshop/README.md) local variant | It separates "pieces installed" from "stations with a gauge between them". Without it, a gain of `line` over `whole` could come from the installed code alone |

A station is not always a model call. In E04 the build stopped 13 of 100 runs before any check, at no cost in tokens. The outline counts a deterministic step (the installer, the build, a type check) as a station with its own gauge.

### What would be measured

| Measure | Reference it comes from |
| --- | --- |
| Correct services per arm. Primary | The thesis |
| The yield of the line against the product of the yields of its stations | Rolled throughput yield ([manufacturing, entry 5](../../research/2026-11-abstractions/manufacturing.md#5-first-pass-yield-and-rolled-throughput-yield)) and the composition check of [`docs/model.md`](../../docs/model.md#5-dose-response-and-the-composition-check) |
| For each gauge: the wrong pieces it lets through and the correct pieces it rejects | Tests in series and signal detection ([other fields, entries 6 and 7](../../research/2026-11-abstractions/other-fields.md#6-diagnostic-testing)). Gauges in a row cut silent defects and add false rejections, so both are counted |
| Silent defects that reach the end of the line | The second half of the owner's refuter |
| For each failed station: was the piece set aside, did the rest go on, and does the record say what is waiting, what is missing and what help is needed | Jidoka and andon ([manufacturing, entry 4](../../research/2026-11-abstractions/manufacturing.md#4-jidoka-andon-and-removing-a-defective-unit-without-stopping-the-flow)), and the control of nonconforming output. This is the owner's condition, and it needs a definition that a script can check |
| Calls and tokens per arm, and per correct service | The arms do not get the same number of calls. The method asks for it to be reported |

### What it depends on

| Dependency | Why |
| --- | --- |
| The verdict of T27 ([E12](../E12-piece-knowledge/README.md)) | With the stations of E04, a line of the five slots would deliver no correct service: `signature` and `webhook` were correct in 0 of 20 runs each. The line can only be tested with stations that sometimes come out right |
| A gauge with a measured error ([E11](../E11-gauge-replay/README.md), T26) | The 12 checks of E04 passed wrong code in 13 of 50 runs. A line multiplies what each gauge lets through. Gauge R&R ([manufacturing, entry 7](../../research/2026-11-abstractions/manufacturing.md#7-measurement-systems-analysis-and-gage-rr)): a gauge is qualified before it is trusted |
| Gauges whose blind spots differ | The public checks and `hidden` share an author. Layers help when their holes differ ([other fields, entry 5](../../research/2026-11-abstractions/other-fields.md#5-swiss-cheese-model)); the three sets of gauges of the armory ([manufacturing, entry 1](../../research/2026-11-abstractions/manufacturing.md#1-gono-go-gauges-and-interchangeable-parts)) are the worker's, the inspector's and a master that checks both |
| A harness that runs several slots in one run | E04 runs one slot per run. The line needs a sequence of stations, a gauge after each, and the set-aside record |

## 3. Controls and the exploratory run

None has run and none is designed. Known in advance:

| Control | Note |
| --- | --- |
| Floor of `whole` | The 7B scored 0 of 34 on the whole service. A control at the floor with a treatment above it is readable for correct services. It leaves the cost per correct service of `whole` without a denominator |
| Correct by construction | The installed code is the reference. As in E02, the unfilled-slot scores say what the line gets for free |
| Can it fail | Yes: the product of the station yields can be near zero, which is the article's own figure of about 7 in 100 for five average stations |

## 4. Results per stack, then pooled

Not run yet.

## 5. Deviations from the preregistration

None. Nothing is preregistered.

## 6. Limits

Known before designing:

- **It overlaps with [E05](../E05-line-vs-workshop/README.md).** T14 already claims that the line reaches correct software more often than the workshop. T28 adds the gauge between stations and the condition that the line does not stop. The two experiments may become one.
- **The five slots do not depend on each other.** Each is a pure function. "Goes on with the rest" is easy when no station needs the output of another. A line with dependent stations is a harder and more honest test, and the bench has none.
- **"Says what help it needs" has no measure yet.** Until it has one that a script can check, the condition cannot be part of a criterion.
- **One task and one piece.** Only the checkout exists.

## 7. What changes

Nothing yet.

- **Registry:** T28 stays `proposed`.
- **Roadmap:** after E12. Its place relative to E05 is open.
- **Next:** the verdict of T27, then the design.

### Open design questions

1. **What a station is.** One slot, one file, one business rule, or one step of a longer route. Whether deterministic steps count.
2. **What "set aside" means for the result.** A service with one piece set aside and declared is not a correct service and is not a silent defect. It needs its own class of outcome.
3. **Whether help arrives.** The line can only report what it needs, or a second worker (a stronger model, a person) can take the piece that was set aside. The second is triage, and it changes the cost.
4. **Whether T28 and T14 are one thesis.**
5. **The model.** The same question as in E12 and T25.

### What the owner must decide

- **Whether E13 and E05 are merged.**
- **The definition of the condition "it does not stop",** so that it can be checked.
- **The order** after E12.
