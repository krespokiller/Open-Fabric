# Planted defects

Six small services in memory, two for each brief (`bench/task/booking.md`, `giftcards.md`, `dispatch.md`). Each one is sound until a flag plants a defect in it, or changes it to another sound design. They score a gauge: a program that checks a service over HTTP. A good gauge refuses the service with a defect and passes the sound ones.

| Set | Files | Who wrote it, and why |
| --- | --- | --- |
| A | `<brief>-a.mjs` | The author of our gauge for that brief (`bench/arms/gauge/<brief>.mjs`), to test that gauge |
| B | `<brief>-b.mjs` | The author of the hidden judge for that brief (`bench/suites/<brief>.mjs`), to test that judge |

**Set B is secret.** Never show its code, its flag names or the names that `check.mjs` prints for it to anyone, person or model, who writes a gauge or the check library. Only its counts can be shared. Set B measures what a gauge catches when its author did not know the defects; it stops measuring that once the author has seen them.

The authors of both sets were AI agents, and each made its defects next to its own checks. So the counts below say that a check still works. They do not say how good our gauges or judges are.

## Use

```js
import { load } from './index.mjs';
const { start, defects, sound, invisible } = await load('booking', 'a');
const app = await start({ port: 0, adminKey, webhookSecret, pspUrl, flags: new Set(defects[0]) });
// app.port is the real port; without flags the service is the reference
await app.close();
```

- `defects` and `sound` are lists of services. Each service is a list of flags that go together.
- `invisible` holds flags that are not counted, each with the reason.
- `start` refuses a flag that it does not know. Every start has a fresh state. `dispatch` ignores `webhookSecret` and `pspUrl`.
- `score()` in `check.mjs` scores any list of tests in the format of `bench/suites/lib.mjs`.

## Check the testbed

From `bench/`. It needs no Docker, no database and no model:

```bash
node gauge-lab/planted/check.mjs                         # everything, about 50 minutes
node gauge-lab/planted/check.mjs --brief booking --set a # one set
node gauge-lab/planted/check.mjs --counts                # without flag names: use this one if you must not see set B
```

It runs the gauge over set A and the judge over set B, on ports 8200 and 8201 (`--port` changes them), and stops each service at its first failed test. It sets its own clock to 12:50 UTC (`--at`), because one defect of set A cannot be seen before 09:00 UTC (`d-48days`: two calendar days in place of 48 hours). The clock only moves inside the process, so a gauge that runs in another process sees the real hour.

## Counts

Measured on 2026-12-23, one process at a time, on a machine with 4 cores that was also running a campaign. The reference passed everywhere.

| Brief | Set | Sound ones passed | Defects caught | Seconds, all | Seconds, sound ones |
| --- | --- | --- | --- | --- | --- |
| booking | A | 16/16 | 74/74 | 298 | 104 |
| booking | B | 15/15 | 85/85 | 634 | 266 |
| giftcards | A | 10/10 | 80/80 | 209 | 49 |
| giftcards | B | 16/16 | 96/96 | 1435 | 872 |
| dispatch | A | 18/18 | 81/82 | 240 | 83 |
| dispatch | B | 11/11 | 84/84 | 107 | 27 |

- The missed one is `d.idemrace.set`. Several copies of one settlement arrive at once, and one of them gets a 409. That refusal then deletes the key, so a later repeat gets a 409 in place of the first settlement. The gauge accepts a 409 while the copies are in flight and does not repeat the request later.
- The seconds depend on the checker.
- In set A, a time with milliseconds is a defect in booking (`d-millis`) and sound in dispatch (`v.ms`), although both briefs write the format in the same way.
