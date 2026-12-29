# E81: the noes of ten servers that are already made

**Running.** Designed on 2026-12-29, before any of its sessions.

| Field | Value |
| --- | --- |
| Status | `running`, exploratory |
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
