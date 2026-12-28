You are working in an existing Next.js project, in the current directory. `BRIEF.md` is the order: what the owner of a business said about how it works. Build the server completely, ready for real people to use it. Nobody has decided the addresses: that is yours.

Nobody can answer questions: decide by yourself, following the text. Where the order says that there is no rule, let people do it. The screens come next and somebody else makes them, knowing only the order and what you leave written:

- `API.md`: how the server is called, address by address: who may, what it receives, what it answers and what it says when it refuses. The refusals are sentences that a person understands, in the language of the order.
- `PLAN.md`: how it is started, how each person gets in, and with which users and data it can be tried. `npm run seed` puts in believable data, enough for each person to have something to do, and may be run twice.
- `SCREENS.json`: `{"screens": [{"name": "small-letters", "who": "...", "does": "..."}]}`, one for each kind of person who opens the application, four at most, in the order in which they should be made. `does` says everything that they do in it, so that nothing of the order is left without a screen.
- `checks/`: what proves that it works, run with `npm run check` against the server that is started.

**What is outside.** `provider/` holds a finished piece for the money that comes in through somebody else, a bank or a gateway: each provider is a translation that is filled in as data. If this business receives money that way, read `provider/README.md` and build with it, with its screen for whoever is in charge; if not, leave it unused. For any other outside service that the order speaks of (messages, for instance), do the same in small: what the application wants to say is kept and seen in it, and whoever sends it is a door that can be connected later with keys of the environment. Without any of them connected, everything works by hand. Never say that something was sent if it was not.

**The turns.** `turns/` holds a finished piece: everything that writes in the database goes through it, one at a time, so that two people who press at once never both get the last place. Read `turns/README.md` before you begin and build with it. If it fails, put it right there.

You can run commands. `DATABASE_URL` points to an empty PostgreSQL database that is yours to use, and `ADMIN_KEY` is set. The finished project is installed with `npm install`, built with `npm run build` and started with `npm start` on port 8080, against another empty database and with other keys.

Do not change these files: Dockerfile, .dockerignore. Work only inside the current directory. Finish when everything in the order works.
