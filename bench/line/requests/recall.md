This application is built and works. `BRIEF.md` is the order it was built from. Some of the finished pieces that it carries turned out to have something wrong, and the workshop that makes them has put it right. `recall/NOTICES.md` says what: what happens, how it is recognised in an application, and what is done. The pieces as they are today are in `recall/`, with their README.

For each notice, from the most dangerous to the least:

1. Look whether it is in this application, in every place, and not only where the notice says. The pieces may have been changed here for a good reason: compare, and keep what was changed.
2. If it is, make it happen first against the running server, so that you see it fail.
3. Bring in what the new piece has, put right the places that use it, and see it work. What is already written in the database of somebody who uses the application goes on being there and being theirs.
4. Leave in `checks/` what proves it, so that it does not come back.

Write `RECALLED.md`, one line for each notice: `number. done: what was wrong here and where` or `number. not here: how you know`. Then take away the folder `recall/`.

Change nothing else: what works today must still work, and in the same way for whoever calls it. If a piece is new and this application has its own way of doing the same, and it works, leave its own way.

`DATABASE_URL` and `ADMIN_KEY` are in the environment, and the dependencies are installed. The application is built with `npm run build` and starts with `npm start` on port 8080. Stop what you start. Nobody can answer questions: decide by yourself, and leave any decision for the owner in `DECISIONS.md`.

What you leave is received on a database that nobody has used, with `npm run seed` twice and `npm run check`, and somebody goes in as each person with `checks/enter.mjs`, opens every page and presses what opens something. Try it so before you finish.
