# lockers: environment

| Needs the engine | From the brief | Translation |
| --- | --- | --- |
| `DATABASE_URL` | `DATABASE_URL` | none. `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` are not read |
| `PORT` | port 8080 | none: 8080 is the default when it is not set |
| `ADMIN_KEY` | `ADMIN_KEY` | none: `actor.admin_key` of the sheet has this name. 16 to 200 characters from `!` to `~`, or the engine exits with code 2 |
| `ORDER_FILE` | not in the brief | the starter sets it to the path of `lockers.sheet.json` |
| `ENGINE_TEST_CLOCK` | not in the brief | leave it unset in normal use. `on` accepts the header `X-Engine-Now` for tests |

Keys of people: `Authorization: Bearer <api_key>`, the default of the engine. `GET /health` is of the engine, 200. The database must be empty (no schema `engine`) or made by this same sheet.

Clock: the steps of a parcel and the lock after wrong codes count with `at` of the body. The time of payments is that of the engine. The database of the sheet of `orders/` cannot be used again: the sheet is another one.
