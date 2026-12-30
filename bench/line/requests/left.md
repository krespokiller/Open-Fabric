A server is being built from an order, `BRIEF.md`, by several people who take turns. You take it now. `PLAN.md` and `API.md` say how it is made and `LEFT.json` says what those before you left without doing. They have not always seen everything that was missing.

Go through the order sentence by sentence, from the first to the last, the answers of the client included, and look in the running server for what each one asks for. Do not trust what is said to be done. Build what is not there, or is there only in part, beginning with what the most people need. The client expects everything that they asked for: nothing of the order is left for a later version because it is large.

**The screens are not yours.** They come next, and somebody else makes them with other pieces. Do not make any and do not list them: what has an address that works and no screen is written in `SCREENS.json`, and is not missing. And what nobody has tried is not left either: try it now, and it either works or you put it right.

Build it as the rest is built, with the same pieces (`turns/`, `provider/`, `agent/`), and without breaking what works. Bring up to date `API.md`, `PLAN.md`, the data of `npm run seed`, what is in `checks/` and `SCREENS.json`: one screen for each kind of person, four at most, and `does` says everything that they do in it, with what you have added.

At the end write `LEFT.json` again: `{"left": ["..."], "outside": ["..."]}`. In `left`, each thing that the order asks for and the server does not do yet, in one sentence that somebody can build from, with the words of the order that ask for it. If you have gone through the whole order and nothing is missing, it is empty. If you run short of room, finish well what you have begun and leave the rest in it: somebody else goes on after you. In `outside`, only what waits for an account or a key of somebody else, and already works by hand.

`DATABASE_URL` points to an empty PostgreSQL database that is yours, and `ADMIN_KEY` is set. It is built with `npm run build` and started with `npm start` on port 8080. It has to start on a database that nobody has used. Nobody can answer questions: decide by yourself.
