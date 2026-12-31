Somebody who has not built this application and cannot see how it is made sat down with a phone, went in as each person and tried the numbers of `THINGS.md`. `NOES.md` holds the ones that they answered no, with what they did and what they saw. `BRIEF.md` is the order; `PLAN.md` and `API.md` say how the application is made.

They may have looked for it where it is not. If a person who knows only `PLAN.md` and the screens did not find it, it is not there for a person: that is a fault too, and it is corrected on the screen or in what `PLAN.md` says of how each person goes in.

For each number of `NOES.md`:

1. Do what they did, on a phone, on a database that has only what `npm run seed` puts in, and see what they saw.
2. Correct the cause, on the server and on the screen, as the rest is built and with the same pieces (`interface/README.md`), and not only that case.
3. Do it again from the first screen and see every part of what the thing says after "Then".

They come back and try those numbers again, in the same way. Nobody reads an answer to them: only what is on the screen counts. Add to `DONE.md` one line for each number: `number. done: what was wrong`.

What works today must still work. If you run short of room, finish well the number that you are on.

`DATABASE_URL` points to an empty PostgreSQL database that is yours, and `ADMIN_KEY` is set. It is built with `npm run build` and started with `npm start` on port 8080. Playwright is installed with a Chromium browser: `require('playwright')` works from any folder. The companies outside are in `checks/world.mjs`: `node checks/world.mjs npm start`. Stop what you start. What you leave is received on a database that nobody has used, with `npm run seed` twice, then somebody goes in as each person and opens every page, then `npm run check`. Nobody can answer questions: decide by yourself.
