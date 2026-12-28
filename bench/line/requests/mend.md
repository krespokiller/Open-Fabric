A project was about to go on to the next station and the gate stayed closed. The gate asks nobody: it builds the project, starts it on a database that nobody has used, runs `npm run seed` twice and `npm run check`, and starts it again. `GATE.md` says what failed and what was said. `BRIEF.md` is the order, and `PLAN.md` and `API.md` say how it is made.

Make it fail first as the gate did, on a new empty database (you may create more next to the one of `DATABASE_URL`). Then correct the cause, and not only that case: whatever makes this fail on a new database will fail for the client on their first day. A check that fails because the application is wrong is put right in the application, and a check that is wrong, in the check; none is taken out so that it passes. What works today keeps working.

Before you finish, go through the four steps of the gate again on another new database, in that order, and see them pass.

`DATABASE_URL` points to an empty PostgreSQL database that is yours, and `ADMIN_KEY` is set. It is built with `npm run build` and started with `npm start` on port 8080. Nobody can answer questions: decide by yourself.
