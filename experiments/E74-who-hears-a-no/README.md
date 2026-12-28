# E74: who hears a no

**Designed, not run yet.** When the server is built, every refusal that somebody of the house can meet is read from the code and shown to the client, person by person. They mark the ones that should not be, and a session corrects.

| Field | Value |
| --- | --- |
| Status | `designed` |
| Thesis | None: it is a station of the line |
| Scope | Claude Code with Haiku, Next.js, servers without screens |
| Proposed by | The assistant, after a reader looked for the root of what still fails in [E73](../E73-whom-a-refusal-binds/README.md) |
| Dates | 2026-12-29 |

## 1. Question

In the lowest server of [E72](../E72-how-much-is-chance/README.md), 42 of the 46 tests that still fail with the law of E73 hang from one limit that the staff should not have. The order says the limit in words that seem to be about the staff themselves, so no law for when nobody says it can know. The client knows it, and nobody asked, because the order seemed to say it.

[E71](../E71-the-line-to-its-end/README.md) already showed the client what had been decided without asking, and it moved nothing. Its list left out what the order says. **What if the list is of each no that each person hears, whether the order says it or not, and it is taken from the code and not from the order?**

## 2. What is done

On the first server of each of the five orders with the law (E73): a session writes the list ([`noes.md`](../../bench/line/requests/noes.md)), the client marks its lines ([`show.mjs`](../../bench/line/show.mjs) with `--marks --remember`), and another session corrects ([`correct.md`](../../bench/line/requests/correct.md)), as in E71.

The server before is examined again just before, because one of the exams gives other results on other days of the week.

## 3. Rule, fixed now

It is tuning: these five have been used. It goes on to a trial with six businesses that nobody has seen, together with the law, if the three hold:

1. Vet passes 75%.
2. The mean of the five rises 5 points or more over the same servers examined the same day.
3. None of the five loses more than 3 points.

2 dollars at most, with 0.35 set aside for each server.

**What the assistant expects:** vet at 80%, the mean up by 8 points, nearly all of it from vet, and one server that loses 1 or 2 points.

## 4. Risks

| Risk | What is done |
| --- | --- |
| The list was thought of from the fault of vet | It names no business. That is why a trial on others comes after |
| The client is played by a model that has its file in sight | It is the same in E71, where it moved nothing. How many lines a person would read is told: it is what it costs them |
| The correction breaks something | The exams of before and after are compared test by test |
