# gauge-lab: rules in, checks out

An experiment ([E19](../../experiments/E19-who-writes-the-gauge/README.md)), not a product. Its author writes the business rules of a service once, as a small program in memory (a **contract**, 170 to 220 lines when Haiku writes it). The kit makes the checks of the finished service from it, without a language model.

| Folder or file | Holds |
| --- | --- |
| `kit/GUIDE.md` | How to write a contract. It is what an agent reads |
| `kit/` | The kit. `node kit/cli.mjs check FILE` tries a contract alone, `compare FILE OTHER` shows where two contracts of one brief differ, `gauge FILE` checks a running service |
| `contracts/` | Three contracts written by the assistant that wrote the kit: the ceiling. Never shown to an agent under test |
| `author/` | The runner of E19: a coding agent writes checks by hand (`free`), a contract (`contract`), or settles two contracts (`pair`). `panel.mjs` gives the questions of a contract to five agents and writes the answers in it. It costs money |
| `heldout/` | Six exams, each written by somebody who does not know the kit: open only `brief.md`, and only after its first score |
| `planted/` | Services with planted defects, to score a gauge. **Set B is secret** for whoever writes a gauge or the kit |
| `score.mjs`, `sweep.sh` | The score of a gauge on a planted set. `BLIND=1` and `--blind` show counts only |
| `ask/` | E06: takes rules out of a brief by lot (`cut.mjs`) and makes the mixed lists of questions (`lists.mjs`). `count.mjs` counts the marks of the clients, `prove.mjs` checks an exam, `met.mjs` counts the rules that each service meets `chain.mjs` says where the others were lost and `ceiling.mjs` whether nobody wrote the question or it was not chosen; they print counts only. `full.md`, `rules.json` and `sheet.json` are only for the client |
| `replay.mjs` | Runs gauges over services that agents built in a campaign |

The folder is outside the hash of the harness, so it can change during a campaign of the matrix. The unit tests are in `../test/gauge-lab.test.mjs`; they use the example of the guide, a library that lends books, which is no brief of the bench.

## How the kit works

1. **Stories.** It invents thousands of series of calls on the rules alone and keeps a few: the ones that reach each rule, and the ones that tell the contract from slightly wrong copies of it. Chance does not reach a limit such as 5 people waiting, so it also insists: one more call of the same, for another thing like it, or by another person who first does all that the first one had to do.
2. **Races.** It looks for calls that fit alone and not together, sends them at the same moment, and accepts any answer that some order of them explains.
3. **From the shape of each call:** repeated calls with one key, a key used for two things, wrong keys and roles, bad values, forged or repeated payment events, a payment provider that fails, long lists, thirty people at once.
4. **What the brief does not say.** The author marks it with `x.unsure`. The kit then accepts any answer, but the service must not break, and a call that it refuses must change nothing. The client, or a panel of agents, can answer the question inside the contract (`answers`), and then it is a rule like the others. The kit also lists what the contract takes for granted.
5. **Two authors.** A contract can run as a service (`kit/serve.mjs`), so the checks of one contract can be sent to another. Each difference is a sentence that somebody read wrong or that the brief left out, found before the product exists.
6. **Dates of its own.** The service is never emptied between checks. When a rule counts for everybody, such as 5 orders in a quarter of an hour or a month that is closed, each check runs some weeks or months away from the others, where the rules say that its story is still the same (`kit/windows.mjs`). Corrected on 2026-12-24: a story that also held calls refused because of today could stay in the dates of now, and in a small calendar the checks filled each other's places and a good service failed. It came out in a unit test that depended on the minute. In 15 contracts of E20 to E22 looked at with the old kit and the new one, no story was held for that reason, so the published results stand; one more did not finish in time.
7. **Checks by hand, if there are some.** `gauge contract.mjs checks.mjs` also asks the checks that an author wrote by hand. Each contract is first served as the finished service and takes them, and the ones that the contracts contradict are left out (`kit/sift.mjs`).
