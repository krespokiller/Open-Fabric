This application is about to be given to the client who asked for it. `BRIEF.md` is their order; `PLAN.md` and `API.md` say how it is made. `THINGS.md` holds some of the things that the order asks for, each with its number. **You answer for those numbers.**

When you finish, nobody tries these numbers before the client does. The client sits down with a phone, goes in as each person and does each one, and only what they see on the screen counts. When that was done with another application as careful as this one, more than half of what its builder had proved for itself was not there for them: the server did it and no screen offered it, a part of what was asked was missing, or the builder had tried less than the thing says.

For each number, one after the other:

1. **Do it as that person would**, on a phone, with what is on the screen. Look at what is left there. What the server can do and has no button does not exist for a person.
2. If it cannot be done, or what is seen is not everything that the thing says, build what is missing, on the server and on the screen, as the rest is built and with the same pieces (`interface/README.md`). Correct the cause and not only this case.
   Each folder at the root with a `README.md` of its own is a finished piece, and what a piece does is not written again beside it. **Money** above all: what is owed, what was paid, by whom, how and for what is only in `ledger/`, if the project has it (`ledger/README.md`). No table of yours repeats it, and whoever receives your work looks for that. If a piece lacks what you need, add it in the piece and say so in one line of `LACKS.md`.
3. **Do it again from the first screen**, on a database that has only what `npm run seed` puts in, and see every part of what the thing says after "Then".

- The person gets to each screen from the first one by what is there to be pressed. A screen without a way in does not exist.
- The client knows the people only by what `PLAN.md` says under how each person goes in. If a thing needs a person who has no name in the data, or another one of the same kind, add them to `npm run seed` and to `checks/enter.mjs`, and to that part of `PLAN.md`. Whatever has to have happened days ago is in the seed too.
- When the thing is about somebody doing what they may not, somebody will also try it by calling the server as that person, with the addresses of `API.md`. Keep `API.md` true.
- **The companies outside are there to try with**, and none of them is real: `checks/world.mjs`. Started with `node checks/world.mjs npm start`, the application is connected to one that sends SMS and WhatsApp and to two payment providers. It is where one reads what the application sent.

Write `DONE.md` as you go, one line for each number: `number. done: what you had to put right, or nothing`. Only what cannot be done here in any way, because it needs an account or a machine of somebody else and cannot be imitated either, is `number. left: why`. That it was not built is not a reason: building it is what you were called for.

What works today must still work. If you run short of room, finish well the number that you are on: somebody else goes on with the rest.

`DATABASE_URL` points to an empty PostgreSQL database that is yours, and `ADMIN_KEY` is set. It is built with `npm run build` and started with `npm start` on port 8080. Playwright is installed with a Chromium browser: `require('playwright')` works from any folder. Stop what you start. What you leave is received on a database that nobody has used, with `npm run seed` twice, then somebody goes in as each person and opens every page, and then `npm run check`. Nobody can answer questions: decide by yourself, and leave any decision for the owner in `DECISIONS.md`.
