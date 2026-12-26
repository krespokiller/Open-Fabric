# Can the 99% of the rough-treatment exam be believed?

An audit by an assistant of the exam run on 54 saved services (6 businesses, 9 each). No check's exact action or value is described here.

**Short answer.** The figure is real for what the exam does: the services were truly run and truly disturbed. It does not mean "99% free of these faults". Of 47 faults planted in six of these services, the exam's own check saw 28, and 11 harmful or risky ones passed all 15 checks.

## 1. The runner

- It builds and runs each service's own code, with a fresh database for each check. No reference takes its place.
- Six untouched services, one per business, passed 15 of 15 under a copy of the exam that only adds a trace. The trace shows real calls failing during the trouble.
- Two checks, "cut halfway" and "copies", were repeated with the trace on all 54 services. Every one of the 2,882 cuts landed, and nothing was dropped in the 52 services that could be judged.
- The exam does have ways to weaken a check without saying so. A result starts as "pass", and some parts are left out when they do not work in calm conditions. None of these was used in those two checks. The other 13 were traced on only six services.
- Unjudged checks are left out of the 99%. A planted fault that broke a service for good gave 15 unjudged checks and no failure.

## 2. Planted faults

Six services, one per business and two per family, were chosen by a rule written before reading their code. Each got at least five faults, one at a time. Three of the 47 were added after the first results, because two checks had seen none of theirs.

| Check | Faults | Seen by its own check |
| --- | --- | --- |
| killed | 3 | 2 |
| restart | 2 | 2 |
| halfway | 3 | 3 |
| away | 4 | 2 |
| late | 2 | 2 |
| first-day | 4 | 0 |
| copies | 3 | 1 |
| storm | 3 | 1 |
| callers | 3 | 1 |
| zone | 4 | 2 |
| time | 3 | 3 |
| many | 3 | 2 |
| secrets | 5 | 3 |
| data-copy | 3 | 2 |
| no-writes | 2 | 2 |
| **All** | **47** | **28** |

The 19 not seen by their own check:

- **2 did no harm** in these conditions.
- **3 were caught by another check.**
- **3 are first-day faults, unjudged or left to luck.** One was repeated six times: three failures and three passes.
- **11 passed all 15 checks:**
  - a date read in the wrong time zone (2);
  - internal errors, or the database password, shown to callers (2);
  - a 500 answer to a badly formed body;
  - a call left half sent that spoils its own repeat and can block the service;
  - a second list cut without saying so;
  - overselling that also happens with a single copy;
  - a value kept in each process's memory;
  - confirmed work not yet safe on disk;
  - new keys kept in clear.

Harm was shown by hand or in the trace for 9 of these 11. The second list was judged by reading, and the disk one needs a power cut, which was not tried.

**28 of 47 is not a detection rate.** The auditor had read the exam, and wrote some faults expecting them to pass.

## 3. The two theatre services with 12 unjudged checks

Each service refuses, openly, an input larger than a limit it invented. The brief sets no limit, and the exam uses a larger input. This is mainly a weakness of the exam: one size should not cost 12 checks. A client with a large enough case would still be refused. With only that limit raised in a copy, both services passed 15 of 15, twice.

## 4. The four failures

All four are real faults of the services, reproduced without the exam's checks:

- **late:** the service never recovers if the database arrives after it does. Only a restart cures it.
- **callers:** a few callers who stop half way block everybody.
- **many (2 services):** a list is cut and nothing says so. A third service of the same business has the same fault with a higher limit, and passes.

## 5. A copy of the data in other hands

The inspector is right. In **18 of 18** `workshop-chassis` services, the key of a newly created person can be read in the database if the creation call carried an idempotency key. The library they share stores answers as they are. Two services of the other families do the same.

The exam searches the right place but never makes such a call. The briefs do not ask for that header there, so it happens only when a client sends it unasked.

If this case were in the exam, the 18 would fail `data-copy`, and the family that now has no failure would have the most.

## What the 99% supports

- **It supports:** these services withstand these particular disturbances, and the result is steady. The second pass repeats the same services, so it adds steadiness, not evidence.
- **It does not support:** "the services are 99% sound", or a ranking of the families. There are only four failures, and two families were given a page or a library that covers much of what the exam tests.
- **Weakest checks:** `first-day`, `copies`, `storm` and `callers`.

## Not done

- Faults were planted in 6 of the 54 services.
- A power cut of the database machine was not tried.
- Limits on lists in other services were found by reading, not by running.
