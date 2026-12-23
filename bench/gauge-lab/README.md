# gauge-lab: rules in, checks out

An experiment ([E19](../../experiments/E19-who-writes-the-gauge/README.md)), not a product. Its author writes the business rules of a service once, as a small program in memory (a **contract**, 170 to 220 lines when Haiku writes it). The kit makes the checks of the finished service from it, without a language model.

| Folder or file | Holds |
| --- | --- |
| `kit/GUIDE.md` | How to write a contract. It is what an agent reads |
| `kit/` | The kit. `node kit/cli.mjs check FILE` tries a contract alone, `compare FILE OTHER` shows where two contracts of one brief differ, `gauge FILE` checks a running service |
| `contracts/` | Three contracts written by the assistant that wrote the kit: the ceiling. Never shown to an agent under test |
| `author/` | The runner of E19: a coding agent writes checks by hand (`free`), a contract (`contract`), or settles two contracts (`pair`). `panel.mjs` gives the questions of a contract to five agents and writes the answers in it. It costs money |
| `heldout/` | Four exams that nobody who works on the kit has seen: open only `brief.md` |
| `planted/` | Services with planted defects, to score a gauge. **Set B is secret** for whoever writes a gauge or the kit |
| `score.mjs`, `sweep.sh` | The score of a gauge on a planted set. `BLIND=1` and `--blind` show counts only |
| `replay.mjs` | Runs gauges over services that agents built in a campaign |

The folder is outside the hash of the harness, so it can change during a campaign of the matrix. The unit tests are in `../test/gauge-lab.test.mjs`; they use the example of the guide, a library that lends books, which is no brief of the bench.

## How the kit works

1. **Stories.** It invents thousands of series of calls on the rules alone and keeps a few: the ones that reach each rule, and the ones that tell the contract from slightly wrong copies of it.
2. **Races.** It looks for calls that fit alone and not together, sends them at the same moment, and accepts any answer that some order of them explains.
3. **From the shape of each call:** repeated calls with one key, a key used for two things, wrong keys and roles, bad values, forged or repeated payment events, a payment provider that fails, long lists, thirty people at once.
4. **What the brief does not say.** The author marks it with `x.unsure`. The kit then accepts any answer, but the service must not break, and a call that it refuses must change nothing. The client, or a panel of agents, can answer the question inside the contract (`answers`), and then it is a rule like the others. The kit also lists what the contract takes for granted.
5. **Two authors.** A contract can run as a service (`kit/serve.mjs`), so the checks of one contract can be sent to another. Each difference is a sentence that somebody read wrong or that the brief left out, found before the product exists.
