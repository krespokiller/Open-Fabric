This application was built from the order in `BRIEF.md`. If `SAID.md` is there, it is what its owner has already corrected. They are going to see again how it works. When something is put plainly before them they correct it, always. What stays wrong is what nobody put before them, and nearly all of it is of one kind: something that should not be possible, and nothing stops it. Nobody finds that by telling how the application is used. It is found by going through everything, in order, and trying it.

First make the grid, in `GRID.md`, for yourself:

- the rows are everything that somebody can do here and everything that happens by itself: each address that writes, each one that shows something about another person, each thing that expires, is charged or is sent. Take them from the code, one by one, and leave none out;
- the columns are always the same: **somebody else does it** (each kind of person, and one of the same kind on what is not theirs); **it is done again**; **too early, too late, or in another order**; **when that thing is already closed, cancelled, paid or gone**; **with nothing, with too much, and exactly at the limit**; **two at once**; **when only a part of it fails**; **what happens then to all that depended on it, and who finds out**.

Start the application and go through the grid square by square, trying it. In each square note in a few words what the application did. Where a square makes no sense, a dash.

Then write `SHOW.md` for the owner, from the grid. A square goes in if neither the order nor `SAID.md` settles it, whoever built it decided it, and an owner could have an opinion about it. Each one is a line that begins with `- `, of 20 words at most, that says one single thing, bare, with who and with its figure: "A client can move somebody else's booking, and that person is told nothing". What is let through is said as such: that it can be done, and not that "it can be managed". When the same happens in several rows, one line. No questions, no advice, no "it seems", nothing that belongs to any program and not to their business.

Put the lines in parts, each with a title (`## `), by the matters of their business as they would name them, and in each part first what would cost them most. Between 60 and 120 lines in all. In their language and with the words of their trade.

Change nothing in the application. `DATABASE_URL` and `ADMIN_KEY` are in the environment, and the dependencies are installed. It is built with `npm run build` and starts with `npm start` on port 8080. Stop what you start.
