A project was about to go on to the next station and the gate stayed closed. The gate asks nobody: it builds the project, starts it on a database that nobody has used, runs `npm run seed` twice and `npm run check`, and starts it again. `GATE.md` says what failed and what was said. `BRIEF.md` is the order, and `PLAN.md` and `API.md` say how it is made.

Make it fail first as the gate did, on a new empty database (you may create more next to the one of `DATABASE_URL`). Then correct the cause, and not only that case: whatever makes this fail on a new database will fail for the client on their first day. A check that fails because the application is wrong is put right in the application, and a check that is wrong, in the check; none is taken out so that it passes. What works today keeps working.

If what failed are the screens, what is said of each page is what somebody saw who went in as each person, on a phone and on a computer: `checks/enter.mjs` says how one goes in, and `interface/README.md` how a page is made. A page that has everything at once is divided into pages with their own address, one for each thing that is done, and the first says what waits today, with how much or how many. Buttons that open the same forms in the same place do not divide it. Nothing that could be done before is lost.

Before you finish, go through the four steps of the gate again on another new database, in that order, and see them pass.

`DATABASE_URL` points to an empty PostgreSQL database that is yours, and `ADMIN_KEY` is set. It is built with `npm run build` and started with `npm start` on port 8080. Nobody can answer questions: decide by yourself.
