# The gauge

A suite of black-box cases that decides whether an engine obeys `norm/norm.md` (version 1.0) and `norm11/norm.md` (version 1.1). It needs Node 22 and a PostgreSQL 16, and no npm packages. It knows nothing about how an engine is made: it starts a command, sends HTTP calls and compares the answers.

## Run it

```bash
nice -n 19 node run.mjs --engine "/path/to/engine" --suite public
nice -n 19 node run.mjs --engine "/path/to/engine" --only stock/claims/a          # one case, or several with commas
nice -n 19 node run.mjs --engine "/path/to/engine" --only "Stock,Balance"         # whole mechanisms
```

| Option | Meaning |
| --- | --- |
| `--engine` | the command that starts the engine. It must be one program with its arguments, because the runner stops it with SIGTERM |
| `--pg` | an administrator URL. Default `postgres://postgres@127.0.0.1:55433/postgres` |
| `--suite` | `public` (default), `hidden` or `all` |
| `--norm` | `1.0`, `1.1` or `all` (default): the version of the norm that the cases are about. An engine of version 1.0 is run with `--norm 1.0`; one of version 1.1 must pass both |
| `--port` | where the engine listens. Default 8141 |
| `--only` | ids or names of mechanisms |
| `--json` | writes all results to a file |
| `--quiet` | prints only the totals |

The exit code is 0 if everything passed, 1 if a case failed and 64 if the options are wrong. Two runs at the same time need two ports.

## What happens

- The runner makes an empty database `gauge_…`, writes the sheet to a file, and starts the engine with `DATABASE_URL`, `PORT`, `ORDER_FILE`, `ENGINE_TEST_CLOCK=on` and the key of the back office. Cases that share a sheet run one after the other in one start. A case with `alone` or its own `env` has a start of its own. A sheet that must be refused has a start and a database of its own, so an engine that starts by mistake does not harm the next case. Every database is dropped at the end.
- If the engine ends in the middle of a case, that case fails and the next ones go on with a new start and an empty database.
- A failure prints the sentence of the norm, the number of the call in the case, the call, what was expected, what was received and the first difference.
- Numbers are compared by their digits: `5.0` in an answer is not `5`.
- Calls "at the same moment" go out on connections that are already open. If one gets 503, which the norm allows, it is sent again.

## A case

The files are arrays of cases. The sheets are in `sheets/`.

| Key | Meaning |
| --- | --- |
| `id`, `mechanism`, `level` | name, group and difficulty from 1 to 3 |
| `norm` | `1.1` if the case is about version 1.1; missing: 1.0 |
| `says` | the sentences of the norm that the case tests, with their sections |
| `sheet`, `change` | a file of `sheets/`, and changes to it: `at` is a JSON pointer, a change without `value` deletes |
| `swap`, `env` | a replacement in the text of the sheet; variables of the environment, `null` removes one |
| `refused` | the engine must refuse the sheet: exit code 2, and on standard error only lines with this `load` code |
| `calls` | `{at, as, method, path, headers, body, expect}`. `at` is the test clock, `as` the key to send. Instead of `body`: `text` (raw), `base64` (bytes) or `fill` (a long body) |
| `together` | calls sent at the same moment, `times` each, and how many answers of each kind are allowed |
| `restart` | SIGTERM and a new start on the same database, perhaps with a changed sheet and an expected exit code |

`match` is `exact` or `subset`; with `subset` the top level of the body may have more keys. In an expected body `$save` keeps a value, `$is` compares with one that was kept, `$match` is a regular expression, `$any` accepts any value (`time`: any time), and among calls at the same moment `$same`, `$distinct` and `$each` say that all are equal, all different, or each one of a list once. `<name>` in a path, a header or a body is a value that was kept.

## Is the gauge right?

- `node selftest.mjs --suite public` runs it against `fake.mjs`, which answers what the cases expect. The perfect one must pass everything. Then it answers one thing wrong in each case where that is possible (another status, one unit more in a number, a missing field, a field too many, another code, one sale too many, one too few, a crash, another load code), and exactly those cases must fail.
- The two folders have the same mechanisms and the same difficulty. A script with a fixed seed dealt the cases; it is kept with the hidden part.
- The expected values were worked out by hand and then compared with a second program written from the text of the norm. The same author wrote both, so a misreading of a sentence can be in both. That program does not check the cases of a refused start whose fault is in the JSON, the schema, the environment or the time zone; those were checked with the schema and by reading.
- What the norm does not decide is in `doubts.md` and is not a case.

`hidden/` is closed to the teams that build an engine.
