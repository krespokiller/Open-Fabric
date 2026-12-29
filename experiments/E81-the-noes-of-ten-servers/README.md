# E81: the noes of ten servers that are already made

**Not taken by its rule: the server that had fallen does not rise.** Laundry goes from 58.7% to 57.6%. The nine others go from 88.4% to 89.9%, and none falls.

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
| Thesis | None: it qualifies a station of the line |
| Scope | The ten servers of [E78](../E78-five-that-did-not-choose/README.md), five businesses, two of each. Claude Code with Haiku, one stack, the client played by a model |
| Proposed by | The assistant, design and rule. The owner has not confirmed it |

## 1. Why

In nearly every trial one or two servers fall 8 to 20 points and decide the mean. A reader looked for what the five lowest have in common (laundry of E78, vet, repairs, coworking and gym). With each fault put right in copies, all pass everything, so the causes are complete ([`causes.csv`](../E78-five-that-did-not-choose/data/causes.csv)).

- In the three that fall furthest, **one cause takes most of it: the application refuses something that nobody asked it to refuse**, about a date, an hour or a state. 35 of the 40 lost tests of laundry, 59 of vet, 10 of repairs.
- In laundry the builder invented it. Its own first walk met the refusal, and it took it for a fault of the walk.

Of four ways to see it before giving the application, on the 168 tests lost in the five:

| | Tests |
| --- | --- |
| The client reads each no of the application (E74) | 84 (50%) |
| Two readings of the order are compared | 37 (22%) |
| Somebody lives an ordinary day in it | 8 (5%) |
| A story of a day | 0 |

The first is a judgement of the reader, made in the servers where the causes were found, and 77 of the 84 are in two of them. In E75 the station won 6, 2, 1, 0, 0 and 0 points. This trial is what is needed to decide.

## 2. What is done

To each of the ten servers, without building it again: a session takes from its code every no that each person can meet (`requests/noes.md`), the client answers each one (`noes.mjs`), and a session corrects (`requests/correct.md`). The station is as it was in E75, without a change. The exam is made to the server before and after, one behind the other, because some of its tests depend on the day.

**Control:** each server is its own. No server is built, so the 3.9 points of chance between two builds do not enter. What enters is what the correction breaks.

**Apart:** the laundry server that fell (`laundry-asked`) is where the cause was found. It is given on its own, and it is not in the mean.

## 3. Rule, fixed now

The station goes into the line for every application if, in the nine others,

1. the mean does not fall, and
2. no server loses more than 3 points,

and `laundry-asked` rises by 15 points or more. It is an insurance: what is asked of it is that it lifts the one that has fallen and harms nobody. If it lifts it and harms one, the correction is what has to be changed. If it does not lift it, the reader was wrong and it stays out.

**What the assistant expects:** `laundry-asked` from 56 to 80 or so, the nine others up 1 point, one of them down 2. About 1.20 dollars. Limit, 3.

## 4. Limits known beforehand

The five businesses were used by the first trials of the line. One correction for each server. That a client who is a person marks the same lines as this one is not known.

## 5. Results, 2026-12-29

| Server | Before | After | Points | Won | Lost | Noes read | Should not be |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Laundry, the one that fell** | 58.7% | 57.6% | **-1.1** | 1 | 2 | 46 | 6 |
| Laundry, the other | 69.6% | 71.7% | 2.2 | 4 | 2 | 52 | 6 |
| Campsite, asked | 90.7% | 90.7% | 0.0 | 0 | 0 | 64 | 4 |
| Campsite, law | 90.7% | 90.7% | 0.0 | 0 | 0 | 60 | 2 |
| Driving, asked | 89.9% | 91.0% | 1.1 | 1 | 0 | 42 | 2 |
| Driving, law | 84.3% | 91.0% | 6.7 | 6 | 0 | 35 | 2 |
| Lockers, asked | 89.2% | 92.8% | 3.6 | 3 | 0 | 11 | 1 |
| Lockers, law | 88.0% | 88.0% | 0.0 | 1 | 1 | 23 | 2 |
| Theatre, asked | 97.7% | 97.7% | 0.0 | 0 | 0 | 29 | 2 |
| Theatre, law | 95.3% | 95.3% | 0.0 | 0 | 0 | 20 | 0 |
| **Mean of the nine** | **88.4%** | **89.9%** | **1.5** | 16 | 3 | | |

1.39 dollars. In one session (theatre, law) a command was killed for lack of memory; its server does not change.

The marks of before are of the same hour as the ones of after. Three are not those of E78 (laundry twice, driving once), because some tests depend on the day or are won and lost by themselves.

## 6. Verdict

The first two conditions hold and the third does not: `laundry-asked` had to rise 15 points and falls 1.1. **It stays out of the line as an insurance.** The assistant expected 80%, and the reader had judged that the client would strike out that refusal: a judgement about what a check would see is not the check.

That it harms nobody and wins 1.5 points for 0.14 dollars is what E75 had already said. Whether that is worth its place is another question, with another rule, and it was not the one of this trial.

## 7. Where it was lost, 2026-12-29

The same reader followed the refusal of laundry through the station.

| Step | |
| --- | --- |
| The list | It was there, in plain words, in three lines of 46 |
| **The client** | **"I never thought of it", the three times.** The talk says nothing of it, and the one sentence of theirs that covers it is wide and its example points the other way |
| The correction | It obeyed: "never thought of it" means that it stays and is written down |

With the three checks taken out by hand, that server scores 85% in three runs. The cause is right, and what was wrong was to suppose that the client would strike it out. In vet and repairs the refusal contradicts something that the client had said in so many words; here it only goes beyond something vague.

**Section 1 is corrected.** Of the 168 tests, the client's reading wins 55 (33%) and not 84. 48 of them are in vet, where the station was tuned: without vet, 7 of 107 (7%). The other three figures of that table are judgements of the same kind, and none has been tried.

The 6 tests won in driving are the doing of the correction, the same in two runs. The 1 won and 2 lost in laundry are chance: they hang from a day that is drawn.

**The exam has a part in it too.** The 35 tests do not ask about this refusal. They need it not to be there, because they live several days in one minute, and whether it may be there rests on one vague sentence of the client. An owner in their senses could keep that refusal. So a fall of 40 points came from one decision that nobody had made, and not from forty faults. From here on, two things are proposed: a trial says, beside the tests lost, **how many causes** they have; and what an exam needs in order to be able to walk is said in the annex that every arm receives.
