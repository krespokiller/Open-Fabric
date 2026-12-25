# The request to the author of the exam (2026-12-25)

Sent as it is, with the folders of the machine taken out.

You write an exam for small web services that somebody else has built. Six businesses, in `in/ask/<business>/`: `full.md` is the brief that the builders got, complete, and `judge.mjs` and `hazards.mjs` are the two exams that the services have already passed or failed. `bed.mjs` and `hazard-bed.mjs` are the reference services with which those exams were proved. Each service is a Next.js project with a PostgreSQL database, built with `npx next build` and started with `npx next start -p PORT`, with `DATABASE_URL`, `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `ADMIN_KEY` and `PORT` in its environment.

The old exams send requests to a service that is up. What is wanted now is what happens to a service in use: everything that goes wrong in the life of a real one, and that those two exams do not look at. You choose the kinds of trouble. Take them from what you know of services that broke, not from what is easy to test. Between 8 and 14 kinds, and each kind in each of the six businesses where it makes sense.

What a check may ask: only what the brief says, or what no owner of such a business would discuss: nothing is lost, nothing is doubled, nobody sees what is not theirs, no secret can be read, the service comes back by itself. Never a taste, a given code of status or a format that the brief does not say. If two careful builders could do it differently and the owner would accept both, there is no check. You can look at the database from outside, but you do not know the names of its tables: a check that looks at it has to work with any.

Nobody has told you who built the services, with what, nor how they did. Do not look for it.

Deliver, in `out/`:

- `kinds.md`: each kind in two or three lines: what happens, why it matters to the owner, what the check asks, and why no careful builder could object.
- `rough.mjs`: a command, `node rough.mjs --service FOLDER --business NAME --port PORT --pg-admin-url URL --out FILE`. It takes a copy of a built service, gives it a new database, starts it, does everything, stops it, drops the database, and writes one line per check: kind, pass or not, and why in a few words. Every check begins from a state that it makes itself, and a service that dies in one check is started again for the next. Every wait has an end: at most 6 minutes per service. Plain Node 22 and `psql`, no packages.
- Reference services, plain Node, one for each business, that pass everything, and for each kind the same service with that fault. Take the beds that exist as a start if they help.
- `prove.mjs`: proves that each reference passes all, twice, and that each fault fails its check and no other. Its result in `proof.txt`, with counts.

In your answer, no rule of a business and no detail of a check: the reader has to stay blind to them. Say the names of the kinds in general words, how many checks each business has, the result of the proof, what you left out and why, and where a check could be unfair to a good service.
